import express from 'express';
import crypto from 'node:crypto';
import {
  extractClientIp,
  sanitizeGuestLabel,
} from '../src/scientific/accessLogUtils.ts';
import {
  normalizeUsernameKey,
  sanitizeServerWorkspaceRun,
} from '../src/scientific/persistenceUtils.ts';
import type { SlidingWindowRateLimiter } from '../src/scientific/pkaAllometryAndRateLimit.ts';
import {
  buildServerShareSnapshotRecord,
  normalizeGovernanceDecision,
  toPublicShareSnapshot,
  type ServerShareSnapshotRecord,
} from '../src/scientific/shareSnapshot.ts';
import { isShareSnapshotExpired } from '../src/scientific/v134Engine.ts';

const SHARE_ID_RE = /^SHR-[a-fA-F0-9]{8,24}$/;

export interface VerifiedFirebaseActor {
  uid: string;
  email: string;
  displayName: string;
  isAdmin: boolean;
}

export interface SharesRouterDeps {
  serverShareSnapshots: ServerShareSnapshotRecord[];
  maxServerShareSnapshots: number;
  workspaceWriteLimiter: SlidingWindowRateLimiter;
  verifyFirebaseBearerToken: (authHeader?: string) => Promise<VerifiedFirebaseActor | null>;
  flushPlatformStoreToDisk: () => void;
}

export function createSharesRouter(deps: SharesRouterDeps): express.Router {
  const router = express.Router();
  const {
    serverShareSnapshots,
    maxServerShareSnapshots,
    workspaceWriteLimiter,
    verifyFirebaseBearerToken,
    flushPlatformStoreToDisk,
  } = deps;

  router.post('/api/shares', async (req, res) => {
    const ip = extractClientIp(
      req.headers as Record<string, string | string[] | undefined>,
      req.socket?.remoteAddress ?? req.ip
    );
    const rl = workspaceWriteLimiter.check(`share:${ip}`);
    if (!rl.allowed) {
      res.status(429).json({ error: 'Too many share creation requests; please retry shortly.' });
      return;
    }

    const verifiedUser = await verifyFirebaseBearerToken(req.headers.authorization);
    const body = (req.body ?? {}) as {
      username?: unknown;
      run?: unknown;
      governanceDecision?: unknown;
      decisionRationale?: unknown;
      redactedSmiles?: unknown;
      watermarkText?: unknown;
      expiresInDays?: unknown;
    };

    let ownerContext: {
      ownerScopeKey: string;
      ownerId: string;
      ownerEmail: string | null;
      ownerDisplayName: string;
      isAuthenticatedOwner: boolean;
    };

    if (verifiedUser) {
      ownerContext = {
        ownerScopeKey: `uid:${verifiedUser.uid}`,
        ownerId: verifiedUser.uid,
        ownerEmail: verifiedUser.email || null,
        ownerDisplayName: verifiedUser.displayName,
        isAuthenticatedOwner: true,
      };
    } else {
      const normalizedUsername = normalizeUsernameKey(body.username) || 'researcher';
      const cleanLabel = sanitizeGuestLabel(body.username) || 'Research Team';
      ownerContext = {
        ownerScopeKey: `guest:${normalizedUsername}`,
        ownerId: `guest_${normalizedUsername.replace(/[^a-z0-9_-]/g, '_').slice(0, 40)}`,
        ownerEmail: null,
        ownerDisplayName: cleanLabel,
        isAuthenticatedOwner: false,
      };
    }

    const sanitizedRun = sanitizeServerWorkspaceRun(body.run, ownerContext);
    if (!sanitizedRun) {
      res
        .status(400)
        .json({ error: 'Valid research run payload is required to create a share link.' });
      return;
    }

    const shareId = `SHR-${crypto.randomBytes(6).toString('hex')}`;
    const record = buildServerShareSnapshotRecord({
      shareId,
      run: sanitizedRun,
      ownerScopeKey: ownerContext.ownerScopeKey,
      ownerId: ownerContext.ownerId,
      ownerDisplayName: ownerContext.ownerDisplayName,
      isAuthenticatedOwner: ownerContext.isAuthenticatedOwner,
      decisionOverride:
        body.governanceDecision !== undefined
          ? normalizeGovernanceDecision(body.governanceDecision)
          : undefined,
      rationaleOverride:
        typeof body.decisionRationale === 'string' ? body.decisionRationale : undefined,
      redactedSmiles: Boolean(body.redactedSmiles),
      watermarkText: typeof body.watermarkText === 'string' ? body.watermarkText : '',
      expiresInDays:
        typeof body.expiresInDays === 'number' && Number.isFinite(body.expiresInDays)
          ? body.expiresInDays
          : null,
    });

    serverShareSnapshots.unshift(record);
    if (serverShareSnapshots.length > maxServerShareSnapshots) {
      serverShareSnapshots.length = maxServerShareSnapshots;
    }
    flushPlatformStoreToDisk();

    res.status(201).json({
      ok: true,
      shareId: record.shareId,
      snapshot: toPublicShareSnapshot(record),
    });
  });

  router.get('/api/shares', async (req, res) => {
    const verifiedUser = await verifyFirebaseBearerToken(req.headers.authorization);
    const normalizedUsername = normalizeUsernameKey(req.query.username);

    let visible: ServerShareSnapshotRecord[] = [];
    if (verifiedUser?.isAdmin) {
      visible = serverShareSnapshots;
    } else if (verifiedUser) {
      visible = serverShareSnapshots.filter((s) => s.ownerScopeKey === `uid:${verifiedUser.uid}`);
    } else if (normalizedUsername) {
      visible = serverShareSnapshots.filter(
        (s) => !s.isAuthenticatedOwner && s.ownerScopeKey === `guest:${normalizedUsername}`
      );
    } else {
      visible = serverShareSnapshots.filter(
        (s) => !s.isAuthenticatedOwner && s.ownerScopeKey === 'guest:researcher'
      );
    }

    res.json({
      shares: visible.slice(0, 40).map((rec) => ({
        ...toPublicShareSnapshot(rec),
        runId: rec.runId,
        revokedAtIso: rec.revokedAtIso,
      })),
    });
  });

  router.get('/api/shares/:shareId', (req, res) => {
    const shareId = String(req.params.shareId ?? '').trim();
    if (!SHARE_ID_RE.test(shareId)) {
      res.status(400).json({ error: 'Invalid share link identifier.' });
      return;
    }

    const found = serverShareSnapshots.find((s) => s.shareId === shareId);
    if (!found) {
      res.status(404).json({ error: 'Share snapshot not found.' });
      return;
    }
    if (!found.active) {
      res
        .status(410)
        .json({ error: 'This share link has been revoked by its owner.', reason: 'revoked' });
      return;
    }
    if (isShareSnapshotExpired(found.expiresAtIso)) {
      res
        .status(410)
        .json({ error: 'This BD Data Room share link has expired.', reason: 'expired' });
      return;
    }

    res.json({
      snapshot: toPublicShareSnapshot(found),
    });
  });

  router.delete('/api/shares/:shareId', async (req, res) => {
    const shareId = String(req.params.shareId ?? '').trim();
    if (!SHARE_ID_RE.test(shareId)) {
      res.status(400).json({ error: 'Invalid share link identifier.' });
      return;
    }

    const found = serverShareSnapshots.find((s) => s.shareId === shareId);
    if (!found) {
      res.status(404).json({ error: 'Share snapshot not found.' });
      return;
    }

    const verifiedUser = await verifyFirebaseBearerToken(req.headers.authorization);
    const normalizedUsername = normalizeUsernameKey(req.query.username) || 'researcher';
    const canRevoke =
      Boolean(verifiedUser?.isAdmin) ||
      (Boolean(verifiedUser) && found.ownerScopeKey === `uid:${verifiedUser!.uid}`) ||
      (!verifiedUser &&
        !found.isAuthenticatedOwner &&
        found.ownerScopeKey === `guest:${normalizedUsername}`);

    if (!canRevoke) {
      res
        .status(403)
        .json({ error: 'Only the snapshot owner or platform admin can revoke this link.' });
      return;
    }

    found.active = false;
    found.revokedAtIso = new Date().toISOString();
    flushPlatformStoreToDisk();

    res.json({
      ok: true,
      shareId: found.shareId,
      revokedAtIso: found.revokedAtIso,
    });
  });

  return router;
}
