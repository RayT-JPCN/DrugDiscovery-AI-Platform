import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Calendar,
  CheckCircle2,
  Clock,
  Cloud,
  Download,
  FileJson,
  Globe,
  KeyRound,
  LogIn,
  LogOut,
  Monitor,
  RefreshCw,
  Search,
  Server,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  Upload,
  UserCheck,
  Users,
} from 'lucide-react';
import type { User } from '../firebase';
import type { Locale } from '../i18n/types';
import { V110_COPY } from '../i18n/v110Translations';
import { V111_COPY } from '../i18n/v111Translations';
import { V112_COPY } from '../i18n/v112Translations';
import {
  buildAccessLogsCsv,
  computeAccessLogStats,
  mergeAndDedupeAccessLogs,
  type AccessEventType,
  type AccessLogEntry,
  type AccessLogStats,
  type AccessPrivacyScope,
  type WhoAmIResponse,
} from '../scientific/accessLogUtils';
import {
  fetchServerAccessLogs,
  isPlatformAdminEmail,
  listCloudAccessLogs,
  listCloudUserProfiles,
  type CloudUserProfile,
} from '../scientific/accessService';
import { computeAccessAnalytics } from '../scientific/clinicalDoseAndSketcher';
import {
  buildAuditSnapshotJson,
  parseAuditSnapshotJson,
} from '../scientific/pkaAllometryAndRateLimit';

interface AuthAndAuditViewProps {
  locale: Locale;
  user: User | null;
  userProfile: CloudUserProfile | null;
  visitorInfo: WhoAmIResponse | null;
  sessionId: string;
  guestLabel: string;
  initialSubTab?: 'login' | 'logs';
  onSignInGoogle: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onSaveGuestLabel: (label: string) => void;
  onGoToWorkspace: () => void;
}

function formatLocalTimestamp(iso: string, locale: Locale): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const loc = locale === 'zh' ? 'zh-CN' : locale === 'ja' ? 'ja-JP' : 'en-US';
  return new Intl.DateTimeFormat(loc, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(date);
}

export const AuthAndAuditView: React.FC<AuthAndAuditViewProps> = ({
  locale,
  user,
  userProfile,
  visitorInfo,
  sessionId,
  guestLabel,
  initialSubTab = 'login',
  onSignInGoogle,
  onSignOut,
  onSaveGuestLabel,
  onGoToWorkspace,
}) => {
  const copy = V110_COPY[locale];
  const analyticsCopy = V111_COPY[locale].auditAnalytics;
  const auditOpsCopy = V112_COPY[locale].auditOps;
  const [subTab, setSubTab] = useState<'login' | 'logs'>(initialSubTab);
  const [guestDraft, setGuestDraft] = useState(guestLabel);
  const [guestSavedMsg, setGuestSavedMsg] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);

  // Access Audit state
  const [logs, setLogs] = useState<AccessLogEntry[]>([]);
  const [snapshotLogs, setSnapshotLogs] = useState<AccessLogEntry[]>([]);
  const [burstThreshold, setBurstThreshold] = useState(15);
  const [multiIpThreshold, setMultiIpThreshold] = useState(3);
  const [snapshotFeedback, setSnapshotFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const snapshotInputRef = useRef<HTMLInputElement | null>(null);
  const [scope, setScope] = useState<AccessPrivacyScope>('session');
  const [siteTotals, setSiteTotals] = useState<AccessLogStats>({
    totalEvents: 0,
    uniqueIps: 0,
    uniqueSessions: 0,
    authenticatedUsers: 0,
    loginEvents: 0,
  });
  const [cloudSynced, setCloudSynced] = useState(false);
  const [isLoadingLogs, setIsLoadingLogs] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [eventFilter, setEventFilter] = useState<'ALL' | AccessEventType>('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [userProfiles, setUserProfiles] = useState<CloudUserProfile[]>([]);

  const isAdmin = Boolean(
    user?.emailVerified &&
      (isPlatformAdminEmail(user.email) || userProfile?.role === 'admin')
  );

  useEffect(() => {
    setGuestDraft(guestLabel);
  }, [guestLabel]);

  const loadAccessLogs = useCallback(async () => {
    setIsLoadingLogs(true);
    try {
      const serverResp = await fetchServerAccessLogs(sessionId, user);
      const serverEntries = serverResp?.logs ?? [];
      if (serverResp) {
        setScope(serverResp.scope);
        setSiteTotals(serverResp.siteTotals);
      }

      const effectiveAdmin = Boolean(serverResp?.isAdmin || isAdmin);
      let cloudEntries: AccessLogEntry[] = [];
      let didCloudSync = false;
      if (user?.emailVerified) {
        try {
          cloudEntries = await listCloudAccessLogs(user, effectiveAdmin);
          didCloudSync = true;
        } catch {
          // Graceful degradation if Firestore read is unavailable
          didCloudSync = false;
        }

        if (effectiveAdmin) {
          try {
            const profiles = await listCloudUserProfiles(user, true);
            setUserProfiles(profiles);
          } catch {
            setUserProfiles([]);
          }
        } else {
          setUserProfiles([]);
        }
      } else {
        setUserProfiles([]);
      }

      setCloudSynced(didCloudSync);
      setLogs(mergeAndDedupeAccessLogs(serverEntries, cloudEntries));
    } finally {
      setIsLoadingLogs(false);
    }
  }, [sessionId, user, isAdmin]);

  useEffect(() => {
    void loadAccessLogs();
  }, [loadAccessLogs, subTab]);

  const mergedLogs = useMemo(
    () => mergeAndDedupeAccessLogs(logs, snapshotLogs),
    [logs, snapshotLogs]
  );

  const visibleStats = useMemo(() => computeAccessLogStats(mergedLogs), [mergedLogs]);

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const fromMs = dateFrom ? Date.parse(`${dateFrom}T00:00:00.000Z`) : null;
    const toMs = dateTo ? Date.parse(`${dateTo}T23:59:59.999Z`) : null;

    return mergedLogs.filter((entry) => {
      if (eventFilter !== 'ALL' && entry.eventType !== eventFilter) return false;
      if (fromMs !== null || toMs !== null) {
        const ts = Date.parse(entry.timestampIso);
        if (Number.isFinite(ts)) {
          if (fromMs !== null && ts < fromMs) return false;
          if (toMs !== null && ts > toMs) return false;
        }
      }
      if (!q) return true;
      return (
        entry.displayName.toLowerCase().includes(q) ||
        (entry.userEmail ?? '').toLowerCase().includes(q) ||
        entry.ip.toLowerCase().includes(q) ||
        entry.tabName.toLowerCase().includes(q) ||
        entry.browser.toLowerCase().includes(q) ||
        entry.os.toLowerCase().includes(q) ||
        entry.sessionId.toLowerCase().includes(q)
      );
    });
  }, [mergedLogs, searchQuery, eventFilter, dateFrom, dateTo]);

  const analytics = useMemo(
    () =>
      computeAccessAnalytics(filteredLogs, Date.now(), {
        burstThreshold,
        multiIpThreshold,
      }),
    [filteredLogs, burstThreshold, multiIpThreshold]
  );
  const maxTrendTotal = useMemo(
    () => Math.max(1, ...analytics.hourlyTrend.map((b) => b.total)),
    [analytics.hourlyTrend]
  );

  const handleGoogleLoginClick = async () => {
    setIsSigningIn(true);
    try {
      await onSignInGoogle();
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleGuestSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveGuestLabel(guestDraft);
    setGuestSavedMsg(copy.login.guestSavedToast);
    setTimeout(() => setGuestSavedMsg(null), 3000);
    onGoToWorkspace();
  };

  const handleExportCsv = () => {
    const csvContent = buildAccessLogsCsv(filteredLogs);
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `drugdiscovery-access-audit-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportJsonSnapshot = () => {
    const jsonContent = buildAuditSnapshotJson(filteredLogs);
    const blob = new Blob([jsonContent], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `drugdiscovery-audit-snapshot-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJsonSnapshot = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const rawText = await file.text();
      const parsed = parseAuditSnapshotJson(rawText);
      if (!parsed.ok) {
        setSnapshotFeedback({
          ok: false,
          text: `${auditOpsCopy.importErrorPrefix}${parsed.error}`,
        });
        return;
      }
      setSnapshotLogs((prev) => mergeAndDedupeAccessLogs(prev, parsed.entries));
      setSnapshotFeedback({
        ok: true,
        text: `${auditOpsCopy.importSuccessPrefix}${parsed.entries.length}`,
      });
    } catch {
      setSnapshotFeedback({
        ok: false,
        text: `${auditOpsCopy.importErrorPrefix}Failed to read snapshot file.`,
      });
    }
  };

  const eventLabel = (eventType: AccessEventType): string => {
    switch (eventType) {
      case 'login':
        return copy.audit.eventLogin;
      case 'logout':
        return copy.audit.eventLogout;
      case 'tab_switch':
        return copy.audit.eventTabSwitch;
      default:
        return copy.audit.eventPageVisit;
    }
  };

  const eventToneClass = (eventType: AccessEventType): string => {
    switch (eventType) {
      case 'login':
        return 'bg-emerald-50 text-emerald-800 border-emerald-200';
      case 'logout':
        return 'bg-amber-50 text-amber-800 border-amber-200';
      case 'tab_switch':
        return 'bg-indigo-50 text-indigo-800 border-indigo-200';
      default:
        return 'bg-sky-50 text-sky-800 border-sky-200';
    }
  };

  return (
    <div data-testid="auth-audit-view" className="space-y-5">
      {/* Page Header & Sub-Tab Switcher */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-slate-900 text-white flex items-center justify-center">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <h1 className="text-lg font-bold text-slate-900 tracking-tight">
              {copy.header.title}
            </h1>
          </div>
          <p className="text-xs text-slate-600">{copy.header.subtitle}</p>
        </div>

        <div className="inline-flex bg-slate-100 border border-slate-200 rounded-lg p-1 self-start lg:self-auto">
          <button
            type="button"
            data-testid="auth-subtab-login"
            onClick={() => setSubTab('login')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-semibold transition-colors ${
              subTab === 'login'
                ? 'bg-white text-slate-900 shadow-xs border border-slate-200'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <KeyRound className="w-3.5 h-3.5" />
            {copy.header.subtabLogin}
          </button>
          <button
            type="button"
            data-testid="auth-subtab-logs"
            onClick={() => setSubTab('logs')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-semibold transition-colors ${
              subTab === 'logs'
                ? 'bg-white text-slate-900 shadow-xs border border-slate-200'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            {copy.header.subtabLogs}
            <span className="ml-1 px-1.5 py-0.5 text-[10px] font-mono rounded bg-slate-100 text-slate-700 border border-slate-200">
              {mergedLogs.length}
            </span>
          </button>
        </div>
      </div>

      {subTab === 'login' ? (
        /* Split 2-Column Enterprise Scientific Login & Account Portal */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left Column: Brand + Server-Detected Connection Context */}
          <div className="lg:col-span-5 bg-slate-900 text-white rounded-xl p-6 flex flex-col justify-between space-y-6 border border-slate-800">
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded bg-teal-500/15 border border-teal-400/30 text-teal-300 text-[11px] font-semibold">
                <Shield className="w-3.5 h-3.5" />
                {copy.login.brandTagline}
              </div>
              <h2 className="text-xl font-bold tracking-tight leading-snug">
                {copy.login.portalTitle}
              </h2>
              <p className="text-xs text-slate-300 leading-relaxed">{copy.login.brandDesc}</p>

              {/* Live Server-Detected IP / Device Card */}
              <div className="bg-slate-800/80 border border-slate-700 rounded-lg p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-teal-300 flex items-center gap-1.5">
                    <Server className="w-3.5 h-3.5" />
                    {copy.login.detectedEnvTitle}
                  </span>
                  <span className="text-[10px] font-mono text-emerald-300">LIVE</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <div className="text-[10px] text-slate-400 uppercase tracking-wider">
                      {copy.login.ipLabel}
                    </div>
                    <div
                      data-testid="detected-ip-value"
                      className="font-mono font-semibold text-white mt-0.5 tabular-nums"
                    >
                      {visitorInfo?.ip ?? 'Detecting...'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400 uppercase tracking-wider">
                      {copy.login.browserOsLabel}
                    </div>
                    <div className="font-medium text-slate-100 mt-0.5">
                      {visitorInfo
                        ? `${visitorInfo.browser} · ${visitorInfo.os}`
                        : 'Detecting...'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400 uppercase tracking-wider">
                      {copy.login.serverTimeLabel}
                    </div>
                    <div className="font-mono text-[11px] text-slate-200 mt-0.5 tabular-nums">
                      {visitorInfo
                        ? formatLocalTimestamp(visitorInfo.serverTimeIso, locale)
                        : '—'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400 uppercase tracking-wider">
                      {copy.login.sessionIdLabel}
                    </div>
                    <div className="font-mono text-[11px] text-slate-300 mt-0.5 truncate">
                      {sessionId}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Security & Privacy Notice */}
            <div className="bg-slate-800/50 border border-slate-700/70 rounded-lg p-3.5 space-y-1">
              <div className="text-[11px] font-semibold text-slate-200 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-teal-400" />
                {copy.login.securityNoteTitle}
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                {copy.login.securityNoteBody}
              </p>
            </div>
          </div>

          {/* Right Column: Login Form OR Signed-In Account Profile */}
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between space-y-6">
            {user ? (
              /* Signed-In Account Profile */
              <div className="space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-200">
                  <div className="flex items-center gap-3.5">
                    {user.photoURL ? (
                      <img
                        src={user.photoURL}
                        alt={user.displayName ?? 'User'}
                        referrerPolicy="no-referrer"
                        className="w-12 h-12 rounded-xl border border-slate-200 object-cover"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-xl bg-teal-600 text-white font-bold text-lg flex items-center justify-center">
                        {(user.displayName ?? user.email ?? 'R').slice(0, 1).toUpperCase()}
                      </div>
                    )}
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-bold text-slate-900">
                          {user.displayName || user.email?.split('@')[0]}
                        </h3>
                        {user.emailVerified && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
                            <CheckCircle2 className="w-3 h-3" />
                            {copy.login.verifiedEmailBadge}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600 font-mono mt-0.5">{user.email}</p>
                      <div className="mt-1.5">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold rounded border ${
                            isAdmin
                              ? 'bg-indigo-50 text-indigo-800 border-indigo-200'
                              : 'bg-slate-100 text-slate-700 border-slate-200'
                          }`}
                        >
                          <UserCheck className="w-3 h-3" />
                          {isAdmin ? copy.login.roleAdmin : copy.login.roleResearcher}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-teal-50 border border-teal-200 text-teal-800 text-[11px] font-semibold">
                    <Cloud className="w-3.5 h-3.5" />
                    {copy.login.cloudSyncActive}
                  </div>
                </div>

                {/* Profile Metadata Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
                    <div className="text-[11px] text-slate-500">{copy.login.uidLabel}</div>
                    <div className="text-xs font-mono font-semibold text-slate-800 mt-1 truncate">
                      {user.uid}
                    </div>
                  </div>
                  <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
                    <div className="text-[11px] text-slate-500">{copy.login.lastLoginIpLabel}</div>
                    <div className="text-xs font-mono font-semibold text-slate-900 mt-1 tabular-nums">
                      {userProfile?.lastLoginIp ?? visitorInfo?.ip ?? '—'}
                    </div>
                  </div>
                  <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
                    <div className="text-[11px] text-slate-500">{copy.login.loginCountLabel}</div>
                    <div className="text-base font-bold text-slate-900 mt-0.5 tabular-nums">
                      {userProfile?.loginCount ?? 1}
                    </div>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={onGoToWorkspace}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors"
                  >
                    {copy.login.goToWorkspaceBtn}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setSubTab('logs')}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-900 border border-teal-200 text-xs font-semibold transition-colors"
                  >
                    <Activity className="w-3.5 h-3.5" />
                    {copy.login.viewMyLogsBtn}
                  </button>
                  <button
                    type="button"
                    data-testid="account-signout-btn"
                    onClick={() => void onSignOut()}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-white hover:bg-rose-50 text-rose-700 border border-rose-200 text-xs font-semibold transition-colors ml-auto"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    {copy.login.signOutBtn}
                  </button>
                </div>
              </div>
            ) : (
              /* Signed-Out Login Form */
              <div className="space-y-5">
                <div>
                  <h3 className="text-base font-bold text-slate-900">{copy.login.portalTitle}</h3>
                  <p className="text-xs text-slate-600 mt-1">{copy.login.portalSubtitle}</p>
                </div>

                {/* Primary Google Sign-In CTA */}
                <button
                  type="button"
                  data-testid="google-signin-btn"
                  disabled={isSigningIn}
                  onClick={() => void handleGoogleLoginClick()}
                  className="w-full inline-flex items-center justify-center gap-2.5 px-4 py-3 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-sm font-semibold transition-colors shadow-xs"
                >
                  <LogIn className="w-4 h-4 text-teal-300" />
                  {isSigningIn ? copy.login.googleSigningIn : copy.login.googleButton}
                </button>

                {/* Divider */}
                <div className="relative flex items-center py-1">
                  <div className="flex-grow border-t border-slate-200" />
                  <span className="flex-shrink mx-3 text-[11px] font-medium text-slate-500">
                    {copy.login.orGuestDivider}
                  </span>
                  <div className="flex-grow border-t border-slate-200" />
                </div>

                {/* Guest Display Label Form */}
                <form onSubmit={handleGuestSubmit} className="space-y-3">
                  <div>
                    <label
                      htmlFor="guest-label-input"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      {copy.login.guestLabelField}
                    </label>
                    <input
                      id="guest-label-input"
                      data-testid="guest-label-input"
                      type="text"
                      maxLength={40}
                      value={guestDraft}
                      onChange={(e) => setGuestDraft(e.target.value)}
                      placeholder={copy.login.guestLabelPlaceholder}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="submit"
                      data-testid="guest-continue-btn"
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold transition-colors"
                    >
                      {copy.login.guestContinueButton}
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setSubTab('logs')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors"
                    >
                      <Activity className="w-3.5 h-3.5" />
                      {copy.login.viewMyLogsBtn}
                    </button>
                  </div>
                  {guestSavedMsg && (
                    <div className="text-xs text-emerald-700 font-medium">{guestSavedMsg}</div>
                  )}
                </form>
              </div>
            )}

            {/* Benefits Checklist */}
            <div className="pt-4 border-t border-slate-200">
              <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-2.5">
                {copy.login.benefitsTitle}
              </div>
              <ul className="space-y-2 text-xs text-slate-700">
                {[copy.login.benefit1, copy.login.benefit2, copy.login.benefit3].map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-teal-600 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      ) : (
        /* Visitor & IP Access Audit Dashboard */
        <div className="space-y-4">
          {/* 4 KPI Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>{copy.audit.kpiCurrentIp}</span>
                <Globe className="w-4 h-4 text-teal-600" />
              </div>
              <div className="text-base font-mono font-bold text-slate-900 mt-1.5 tabular-nums truncate">
                {visitorInfo?.ip ?? '—'}
              </div>
              <div className="text-[11px] text-slate-500 mt-1 flex items-center gap-1">
                <Monitor className="w-3 h-3" />
                {visitorInfo ? `${visitorInfo.browser} / ${visitorInfo.os}` : '—'}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>{copy.audit.kpiTotalEvents}</span>
                <Activity className="w-4 h-4 text-indigo-600" />
              </div>
              <div className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                {visibleStats.totalEvents}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                {copy.audit.kpiSiteTotalHint}: {siteTotals.totalEvents}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>{copy.audit.kpiUniqueIps}</span>
                <Server className="w-4 h-4 text-sky-600" />
              </div>
              <div className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                {visibleStats.uniqueIps}
                <span className="text-sm font-normal text-slate-400 ml-1">
                  / {visibleStats.uniqueSessions}
                </span>
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                {copy.audit.kpiSiteTotalHint}: {siteTotals.uniqueIps} IP · {siteTotals.uniqueSessions} sess
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>{copy.audit.kpiAuthUsers}</span>
                <Users className="w-4 h-4 text-emerald-600" />
              </div>
              <div className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                {visibleStats.authenticatedUsers}
                <span className="text-sm font-normal text-slate-400 ml-1">
                  / {visibleStats.loginEvents}
                </span>
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                {cloudSynced ? copy.audit.cloudSyncStatus : copy.audit.cloudSyncLocalOnly}
              </div>
            </div>
          </div>

          {/* Privacy Scope Notice Banner */}
          <div
            data-testid="access-scope-banner"
            className={`rounded-xl border px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              scope === 'admin'
                ? 'bg-indigo-50/70 border-indigo-200 text-indigo-950'
                : scope === 'user'
                  ? 'bg-teal-50/70 border-teal-200 text-teal-950'
                  : 'bg-slate-50 border-slate-200 text-slate-800'
            }`}
          >
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <div className="text-xs font-bold">
                  {scope === 'admin'
                    ? copy.audit.scopeAdminTitle
                    : scope === 'user'
                      ? copy.audit.scopeUserTitle
                      : copy.audit.scopeSessionTitle}
                </div>
                <p className="text-[11px] opacity-85 mt-0.5">
                  {scope === 'admin'
                    ? copy.audit.scopeAdminDesc
                    : scope === 'user'
                      ? copy.audit.scopeUserDesc
                      : copy.audit.scopeSessionDesc}
                </p>
              </div>
            </div>

            {!user && (
              <button
                type="button"
                onClick={() => setSubTab('login')}
                className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors"
              >
                <LogIn className="w-3.5 h-3.5" />
                {copy.audit.signInPromptBtn}
              </button>
            )}
          </div>

          {/* Rate Limit & Security Header Posture Strip */}
          <div className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 flex items-center gap-2 text-[11px] text-slate-600">
            <Shield className="w-3.5 h-3.5 text-teal-600 shrink-0" />
            <span>{auditOpsCopy.rateLimitInfo}</span>
          </div>

          {/* Anomaly Detection Banner with Customizable Thresholds */}
          <div
            data-testid="access-anomaly-banner"
            className={`rounded-xl border px-4 py-3 space-y-2.5 ${
              analytics.anomalies.length === 0
                ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                : 'bg-amber-50 border-amber-300 text-amber-950'
            }`}
          >
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
              {analytics.anomalies.length === 0 ? (
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs font-bold">{analyticsCopy.anomalyClearTitle}</div>
                    <p className="text-[11px] opacity-85 mt-0.5">{analyticsCopy.anomalyClearDesc}</p>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-2 text-xs font-bold">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>
                    {analyticsCopy.anomalyAlertTitle} ({analytics.anomalies.length})
                  </span>
                </div>
              )}

              {/* Live Threshold Controls */}
              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                <span className="inline-flex items-center gap-1 text-slate-600 font-medium">
                  <SlidersHorizontal className="w-3 h-3" />
                </span>
                <label className="inline-flex items-center gap-1.5 bg-white/80 border border-slate-200 rounded-md px-2 py-1 text-slate-700">
                  <span>{auditOpsCopy.burstThresholdLabel}</span>
                  <input
                    type="number"
                    min={3}
                    max={200}
                    data-testid="audit-burst-threshold-input"
                    value={burstThreshold}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (Number.isFinite(val)) setBurstThreshold(Math.max(3, Math.min(200, Math.round(val))));
                    }}
                    className="w-12 px-1 py-0.5 text-center font-mono font-semibold border border-slate-200 rounded bg-white text-slate-900"
                  />
                </label>
                <label className="inline-flex items-center gap-1.5 bg-white/80 border border-slate-200 rounded-md px-2 py-1 text-slate-700">
                  <span>{auditOpsCopy.multiIpThresholdLabel}</span>
                  <input
                    type="number"
                    min={2}
                    max={20}
                    data-testid="audit-multiip-threshold-input"
                    value={multiIpThreshold}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (Number.isFinite(val)) setMultiIpThreshold(Math.max(2, Math.min(20, Math.round(val))));
                    }}
                    className="w-10 px-1 py-0.5 text-center font-mono font-semibold border border-slate-200 rounded bg-white text-slate-900"
                  />
                </label>
              </div>
            </div>

            {analytics.anomalies.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {analytics.anomalies.map((anom) => (
                  <span
                    key={anom.id}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-[11px] font-semibold ${
                      anom.severity === 'high'
                        ? 'bg-rose-100 text-rose-900 border-rose-300'
                        : anom.severity === 'warning'
                          ? 'bg-amber-100 text-amber-900 border-amber-300'
                          : 'bg-sky-100 text-sky-900 border-sky-200'
                    }`}
                  >
                    <span>
                      {anom.code === 'BURST_TRAFFIC'
                        ? analyticsCopy.anomalyBurst
                        : anom.code === 'BOT_ACTIVITY'
                          ? analyticsCopy.anomalyBot
                          : analyticsCopy.anomalyMultiIp}
                    </span>
                    <span className="font-mono">
                      ({anom.subject} · {anom.metricValue})
                    </span>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* 12-Hour UTC Trend + Device & Timezone Distribution */}
          <div
            data-testid="access-analytics-panel"
            className="grid grid-cols-1 lg:grid-cols-12 gap-4"
          >
            {/* 12-Hour Trend Bar Chart */}
            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-4 space-y-3">
              <div>
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                  <BarChart3 className="w-3.5 h-3.5 text-teal-600" />
                  <span>{analyticsCopy.trendTitle}</span>
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5">{analyticsCopy.trendSubtitle}</p>
              </div>

              <div className="grid grid-cols-12 gap-1.5 items-end h-28 pt-2">
                {analytics.hourlyTrend.map((bucket) => {
                  const totalH = Math.max(
                    bucket.total > 0 ? 12 : 4,
                    Math.round((bucket.total / maxTrendTotal) * 100)
                  );
                  const loginH =
                    bucket.logins > 0
                      ? Math.max(10, Math.round((bucket.logins / maxTrendTotal) * 100))
                      : 0;
                  return (
                    <div
                      key={bucket.hourKey}
                      title={`${bucket.label} UTC · Total: ${bucket.total}, Logins: ${bucket.logins}`}
                      className="flex flex-col items-center gap-1 h-full justify-end"
                    >
                      <div className="text-[9px] font-mono text-slate-500 tabular-nums">
                        {bucket.total > 0 ? bucket.total : ''}
                      </div>
                      <div className="w-full flex-1 flex items-end justify-center relative">
                        <div
                          className={`w-full max-w-[20px] rounded-t transition-all ${
                            bucket.total > 0 ? 'bg-teal-500/80' : 'bg-slate-100'
                          }`}
                          style={{ height: `${totalH}%` }}
                        />
                        {loginH > 0 && (
                          <div
                            className="w-full max-w-[20px] rounded-t bg-emerald-700 absolute bottom-0"
                            style={{ height: `${loginH}%` }}
                          />
                        )}
                      </div>
                      <div className="text-[9px] font-mono text-slate-400 tabular-nums">
                        {bucket.label.slice(0, 2)}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Device Breakdown */}
            <div className="lg:col-span-3 bg-white border border-slate-200 rounded-xl p-4 space-y-3">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                <Monitor className="w-3.5 h-3.5 text-indigo-600" />
                <span>{analyticsCopy.deviceTitle}</span>
              </div>
              <div className="space-y-2.5">
                {analytics.deviceBreakdown.length === 0 ? (
                  <p className="text-xs text-slate-400">—</p>
                ) : (
                  analytics.deviceBreakdown.map((item) => (
                    <div key={item.label} className="space-y-1">
                      <div className="flex justify-between text-[11px]">
                        <span className="font-medium text-slate-700 uppercase">{item.label}</span>
                        <span className="font-mono tabular-nums text-slate-900 font-semibold">
                          {item.count} ({item.pct}%)
                        </span>
                      </div>
                      <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-indigo-500 rounded-full"
                          style={{ width: `${Math.max(6, item.pct)}%` }}
                        />
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Timezone Breakdown */}
            <div className="lg:col-span-3 bg-white border border-slate-200 rounded-xl p-4 space-y-3">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                <Globe className="w-3.5 h-3.5 text-sky-600" />
                <span>{analyticsCopy.timezoneTitle}</span>
              </div>
              <div className="space-y-2.5">
                {analytics.timezoneBreakdown.length === 0 ? (
                  <p className="text-xs text-slate-400">—</p>
                ) : (
                  analytics.timezoneBreakdown.map((item) => (
                    <div key={item.label} className="space-y-1">
                      <div className="flex justify-between gap-2 text-[11px]">
                        <span className="font-mono text-slate-700 truncate">{item.label}</span>
                        <span className="font-mono tabular-nums text-slate-900 font-semibold shrink-0">
                          {item.count} ({item.pct}%)
                        </span>
                      </div>
                      <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-sky-500 rounded-full"
                          style={{ width: `${Math.max(6, item.pct)}%` }}
                        />
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Filter Toolbar + Audit Log Table */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
              <div className="flex flex-1 flex-wrap items-center gap-2.5">
                <div className="relative flex-1 min-w-[200px] max-w-sm">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    data-testid="access-search-input"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={copy.audit.searchPlaceholder}
                    className="w-full pl-8 pr-3 py-2 rounded-lg border border-slate-300 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600"
                  />
                </div>

                <select
                  data-testid="access-event-filter"
                  value={eventFilter}
                  onChange={(e) => setEventFilter(e.target.value as 'ALL' | AccessEventType)}
                  className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500/30"
                >
                  <option value="ALL">{copy.audit.filterAll}</option>
                  <option value="page_visit">{copy.audit.eventPageVisit}</option>
                  <option value="login">{copy.audit.eventLogin}</option>
                  <option value="logout">{copy.audit.eventLogout}</option>
                  <option value="tab_switch">{copy.audit.eventTabSwitch}</option>
                </select>

                {/* Date Range Filter */}
                <div className="inline-flex items-center gap-1.5 text-xs">
                  <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <input
                    type="date"
                    data-testid="access-date-from"
                    aria-label={analyticsCopy.dateFromLabel}
                    value={dateFrom}
                    onChange={(e) => setDateFrom(e.target.value)}
                    className="px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-xs text-slate-700 font-mono"
                  />
                  <span className="text-slate-400">–</span>
                  <input
                    type="date"
                    data-testid="access-date-to"
                    aria-label={analyticsCopy.dateToLabel}
                    value={dateTo}
                    onChange={(e) => setDateTo(e.target.value)}
                    className="px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-xs text-slate-700 font-mono"
                  />
                  {(dateFrom || dateTo) && (
                    <button
                      type="button"
                      onClick={() => {
                        setDateFrom('');
                        setDateTo('');
                      }}
                      className="px-2 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-medium text-slate-600 cursor-pointer"
                    >
                      {analyticsCopy.clearDatesBtn}
                    </button>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <input
                  ref={snapshotInputRef}
                  type="file"
                  accept=".json,application/json"
                  onChange={(e) => void handleImportJsonSnapshot(e)}
                  className="hidden"
                />
                <button
                  type="button"
                  data-testid="access-refresh-btn"
                  onClick={() => void loadAccessLogs()}
                  disabled={isLoadingLogs}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isLoadingLogs ? 'animate-spin' : ''}`} />
                  {copy.audit.refreshBtn}
                </button>
                <button
                  type="button"
                  data-testid="access-import-json-btn"
                  onClick={() => snapshotInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-teal-200 bg-teal-50 hover:bg-teal-100 text-xs font-semibold text-teal-800 transition-colors cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  {auditOpsCopy.importJsonBtn}
                </button>
                <button
                  type="button"
                  data-testid="access-export-json-btn"
                  onClick={handleExportJsonSnapshot}
                  disabled={filteredLogs.length === 0}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
                >
                  <FileJson className="w-3.5 h-3.5" />
                  {auditOpsCopy.exportJsonBtn}
                </button>
                <button
                  type="button"
                  data-testid="access-export-csv-btn"
                  onClick={handleExportCsv}
                  disabled={filteredLogs.length === 0}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  {copy.audit.exportCsvBtn}
                </button>
              </div>
            </div>

            {snapshotFeedback && (
              <div
                data-testid="audit-snapshot-feedback"
                className={`px-4 py-2 text-xs font-medium border-b ${
                  snapshotFeedback.ok
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-rose-50 border-rose-200 text-rose-800'
                }`}
              >
                {snapshotFeedback.text}
              </div>
            )}

            {/* Table */}
            <div className="overflow-x-auto">
              <table data-testid="access-log-table" className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
                    <th className="py-2.5 px-4 whitespace-nowrap">{copy.audit.colTime}</th>
                    <th className="py-2.5 px-4 whitespace-nowrap">{copy.audit.colUser}</th>
                    <th className="py-2.5 px-4 whitespace-nowrap">{copy.audit.colIp}</th>
                    <th className="py-2.5 px-4 whitespace-nowrap">{copy.audit.colEvent}</th>
                    <th className="py-2.5 px-4 whitespace-nowrap">{copy.audit.colTab}</th>
                    <th className="py-2.5 px-4 whitespace-nowrap">{copy.audit.colEnv}</th>
                    <th className="py-2.5 px-4 whitespace-nowrap">{copy.audit.colSource}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {isLoadingLogs && filteredLogs.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-slate-500">
                        {copy.audit.loadingText}
                      </td>
                    </tr>
                  ) : filteredLogs.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center">
                        <div className="text-sm font-semibold text-slate-700">
                          {copy.audit.emptyTitle}
                        </div>
                        <div className="text-xs text-slate-500 mt-1">{copy.audit.emptyDesc}</div>
                      </td>
                    </tr>
                  ) : (
                    filteredLogs.map((entry) => (
                      <tr
                        key={entry.id}
                        data-testid="access-log-row"
                        className="hover:bg-slate-50/80 transition-colors"
                      >
                        <td className="py-2.5 px-4 whitespace-nowrap font-mono text-[11px] text-slate-700 tabular-nums">
                          <div className="flex items-center gap-1.5">
                            <Clock className="w-3 h-3 text-slate-400 shrink-0" />
                            <span>{formatLocalTimestamp(entry.timestampIso, locale)}</span>
                          </div>
                        </td>
                        <td className="py-2.5 px-4 whitespace-nowrap">
                          <div className="font-semibold text-slate-900">{entry.displayName}</div>
                          <div className="text-[11px] text-slate-500 font-mono">
                            {entry.userEmail ?? `session:${entry.sessionId.slice(-8)}`}
                          </div>
                        </td>
                        <td className="py-2.5 px-4 whitespace-nowrap font-mono font-semibold text-slate-900 tabular-nums">
                          {entry.ip}
                        </td>
                        <td className="py-2.5 px-4 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded border text-[11px] font-semibold ${eventToneClass(
                              entry.eventType
                            )}`}
                          >
                            {eventLabel(entry.eventType)}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 whitespace-nowrap font-mono text-[11px] text-slate-700">
                          {entry.tabName}
                        </td>
                        <td className="py-2.5 px-4 whitespace-nowrap text-slate-700">
                          {entry.browser} · {entry.os}
                          <span className="ml-1.5 text-[10px] uppercase text-slate-400">
                            ({entry.deviceType})
                          </span>
                        </td>
                        <td className="py-2.5 px-4 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-semibold ${
                              entry.source === 'cloud'
                                ? 'bg-teal-50 text-teal-800 border-teal-200'
                                : 'bg-slate-100 text-slate-700 border-slate-200'
                            }`}
                          >
                            {entry.source === 'cloud' ? (
                              <Cloud className="w-3 h-3" />
                            ) : (
                              <Server className="w-3 h-3" />
                            )}
                            {entry.source === 'cloud'
                              ? copy.audit.sourceCloud
                              : copy.audit.sourceServer}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Admin-Only Registered Researcher Directory (Cloud Firestore /users) */}
          {isAdmin && (
            <div
              data-testid="admin-user-directory"
              className="bg-white border border-indigo-200 rounded-xl overflow-hidden"
            >
              <div className="px-4 py-3.5 bg-indigo-50/60 border-b border-indigo-100 flex items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-xs font-bold text-indigo-950">
                    <Users className="w-4 h-4 text-indigo-700" />
                    <span>{analyticsCopy.userDirectoryTitle}</span>
                    <span className="px-1.5 py-0.5 text-[10px] font-mono rounded bg-white text-indigo-800 border border-indigo-200">
                      {userProfiles.length}
                    </span>
                  </div>
                  <p className="text-[11px] text-indigo-800/80 mt-0.5">
                    {analyticsCopy.userDirectorySubtitle}
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-[11px] text-slate-500">
                      <th className="py-2 px-4">{analyticsCopy.userDirColUser}</th>
                      <th className="py-2 px-4">{analyticsCopy.userDirColRole}</th>
                      <th className="py-2 px-4">{analyticsCopy.userDirColIp}</th>
                      <th className="py-2 px-4 text-right">{analyticsCopy.userDirColLogins}</th>
                      <th className="py-2 px-4">{analyticsCopy.userDirColLastSeen}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {userProfiles.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-6 text-center text-slate-500">
                          {analyticsCopy.userDirEmpty}
                        </td>
                      </tr>
                    ) : (
                      userProfiles.map((prof) => (
                        <tr key={prof.uid} className="hover:bg-slate-50/80">
                          <td className="py-2.5 px-4">
                            <div className="font-semibold text-slate-900">{prof.displayName}</div>
                            <div className="text-[11px] font-mono text-slate-500">{prof.email}</div>
                          </td>
                          <td className="py-2.5 px-4">
                            <span
                              className={`inline-flex px-2 py-0.5 rounded border text-[10px] font-semibold ${
                                prof.role === 'admin'
                                  ? 'bg-indigo-50 text-indigo-800 border-indigo-200'
                                  : 'bg-slate-100 text-slate-700 border-slate-200'
                              }`}
                            >
                              {prof.role}
                            </span>
                          </td>
                          <td className="py-2.5 px-4 font-mono tabular-nums text-slate-800">
                            {prof.lastLoginIp || '—'}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono font-semibold tabular-nums text-slate-900">
                            {prof.loginCount}
                          </td>
                          <td className="py-2.5 px-4 font-mono text-[11px] text-slate-600 tabular-nums">
                            {prof.lastLoginAtIso
                              ? formatLocalTimestamp(prof.lastLoginAtIso, locale)
                              : '—'}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
