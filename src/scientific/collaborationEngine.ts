export type MoleculeTag = 'LEAD' | 'BACKUP' | 'SYNTHESIZE' | 'REJECTED' | 'REVIEWING';
export type DmtaStage = 'DESIGN' | 'MAKE' | 'TEST' | 'ANALYZE';
export type ReviewerRoleTag = 'MedChem' | 'DMPK' | 'Tox' | 'Biology' | 'Admin';

export const MOLECULE_TAGS: MoleculeTag[] = ['LEAD', 'BACKUP', 'SYNTHESIZE', 'REVIEWING', 'REJECTED'];
export const DMTA_STAGES: DmtaStage[] = ['DESIGN', 'MAKE', 'TEST', 'ANALYZE'];
export const REVIEWER_ROLES: ReviewerRoleTag[] = ['MedChem', 'DMPK', 'Tox', 'Biology', 'Admin'];

export interface MoleculeAnnotationItem {
  id: string;
  ownerId: string;
  ownerEmail: string;
  targetSymbol: string;
  moleculeName: string;
  smiles: string;
  tag: MoleculeTag;
  dmtaStage: DmtaStage;
  mpoScore: number;
  note: string;
  status: 'active' | 'archived';
  storageMode: 'cloud' | 'local';
  createdAtIso: string;
  updatedAtIso: string;
}

export interface MoleculeCommentItem {
  id: string;
  annotationId: string;
  ownerId: string;
  authorEmail: string;
  roleTag: ReviewerRoleTag;
  body: string;
  createdAtIso: string;
}

export function sanitizeAnnotationPayload(input: {
  targetSymbol: string;
  moleculeName: string;
  smiles: string;
  tag: MoleculeTag;
  dmtaStage: DmtaStage;
  mpoScore: number;
  note: string;
}) {
  const tag: MoleculeTag = MOLECULE_TAGS.includes(input.tag) ? input.tag : 'REVIEWING';
  const dmtaStage: DmtaStage = DMTA_STAGES.includes(input.dmtaStage) ? input.dmtaStage : 'DESIGN';
  const mpo = Number.isFinite(input.mpoScore)
    ? Math.max(0, Math.min(100, Number(input.mpoScore.toFixed(1))))
    : 70;
  return {
    targetSymbol: input.targetSymbol.trim().slice(0, 40) || 'GCK',
    moleculeName: input.moleculeName.trim().slice(0, 120) || 'Lead Candidate',
    smiles: input.smiles.trim().slice(0, 500) || 'CCO',
    tag,
    dmtaStage,
    mpoScore: mpo,
    note: input.note.trim().slice(0, 600),
  };
}

export function sanitizeCommentPayload(input: {
  roleTag: ReviewerRoleTag;
  body: string;
}) {
  const roleTag: ReviewerRoleTag = REVIEWER_ROLES.includes(input.roleTag)
    ? input.roleTag
    : 'MedChem';
  const body = input.body.trim().slice(0, 1000);
  return {
    roleTag,
    body,
  };
}

export function groupAnnotationsByDmtaStage(
  items: MoleculeAnnotationItem[]
): Record<DmtaStage, MoleculeAnnotationItem[]> {
  const grouped: Record<DmtaStage, MoleculeAnnotationItem[]> = {
    DESIGN: [],
    MAKE: [],
    TEST: [],
    ANALYZE: [],
  };
  for (const item of items) {
    if (item.status === 'archived') continue;
    const stage = DMTA_STAGES.includes(item.dmtaStage) ? item.dmtaStage : 'DESIGN';
    grouped[stage].push(item);
  }
  return grouped;
}

export function getNextDmtaStage(stage: DmtaStage): DmtaStage {
  const idx = DMTA_STAGES.indexOf(stage);
  if (idx < 0 || idx >= DMTA_STAGES.length - 1) return 'DESIGN';
  return DMTA_STAGES[idx + 1];
}

export function buildSeedAnnotations(): MoleculeAnnotationItem[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'SEED_ANNO_DORZAGLIATIN',
      ownerId: 'local-preview',
      ownerEmail: 'medchem@wangcai-studio.ai',
      targetSymbol: 'GCK',
      moleculeName: 'Dorzagliatin (HMS5552, Approved GKA)',
      smiles: 'C[C@H](CO)Oc1cc(Oc2ccc(C(=O)Nc3cn[nH]c3C)cc2)cc(C(=O)N2CCC(O)CC2)c1',
      tag: 'LEAD',
      dmtaStage: 'ANALYZE',
      mpoScore: 86.4,
      note: '4 mM 空腹无低糖过激，肝脏+胰岛双激活窗口最优，作为基准对照。',
      status: 'active',
      storageMode: 'local',
      createdAtIso: now,
      updatedAtIso: now,
    },
    {
      id: 'SEED_ANNO_AZD1656',
      ownerId: 'local-preview',
      ownerEmail: 'dmpk@wangcai-studio.ai',
      targetSymbol: 'GCK',
      moleculeName: 'AZD1656 (Hepatoselective-biased GKA)',
      smiles: 'COc1ccc(C(=O)Nc2nccs2)cc1Oc1cc(C(=O)N(C)C)cc(OC(C)C)c1',
      tag: 'BACKUP',
      dmtaStage: 'TEST',
      mpoScore: 79.2,
      note: '需重点复核 14 天微粒体清除与长期糖原蓄积指标。',
      status: 'active',
      storageMode: 'local',
      createdAtIso: now,
      updatedAtIso: now,
    },
    {
      id: 'SEED_ANNO_PIRAGLIATIN',
      ownerId: 'local-preview',
      ownerEmail: 'tox@wangcai-studio.ai',
      targetSymbol: 'GCK',
      moleculeName: 'Piragliatin (RO4389620, Discontinued)',
      smiles: 'CS(=O)(=O)c1ccc(C(CC2CCCC2)C(=O)Nc2nccs2)cc1Cl',
      tag: 'REJECTED',
      dmtaStage: 'DESIGN',
      mpoScore: 44.8,
      note: '芳基砜刚性锁致低糖风险超标；建议在 2D 画板替换极性酰胺后重入 Design。',
      status: 'active',
      storageMode: 'local',
      createdAtIso: now,
      updatedAtIso: now,
    },
  ];
}

export function buildSeedComments(): Record<string, MoleculeCommentItem[]> {
  const now = new Date().toISOString();
  return {
    SEED_ANNO_DORZAGLIATIN: [
      {
        id: 'SEED_CMT_1',
        annotationId: 'SEED_ANNO_DORZAGLIATIN',
        ownerId: 'local-preview',
        authorEmail: 'medchem@wangcai-studio.ai',
        roleTag: 'MedChem',
        body: '吡唑-酰胺双氢键精准锚定 Arg63，建议下一轮保留母核仅优化吡啶环溶解度。',
        createdAtIso: now,
      },
      {
        id: 'SEED_CMT_2',
        annotationId: 'SEED_ANNO_DORZAGLIATIN',
        ownerId: 'local-preview',
        authorEmail: 'dmpk@wangcai-studio.ai',
        roleTag: 'DMPK',
        body: '人肝微粒体 t1/2 > 60 min，CYP3A4 TDI 阴性，满足 BID/QD 口服给药要求。',
        createdAtIso: now,
      },
    ],
  };
}
