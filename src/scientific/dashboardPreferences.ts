export type PinnableDashboardModuleId =
  | 'targetMoa'
  | 'coreMl'
  | 'paretoMmp'
  | 'wetLabBatch'
  | 'pkPd'
  | 'safety';

export interface PinnableModuleMeta {
  id: PinnableDashboardModuleId;
  sectionId: string;
  labelZh: string;
  labelEn: string;
}

export const PINNABLE_DASHBOARD_MODULES: PinnableModuleMeta[] = [
  {
    id: 'targetMoa',
    sectionId: 'sec-target-mechanism',
    labelZh: '靶点机制动力学',
    labelEn: 'Target MoA Kinetics',
  },
  {
    id: 'coreMl',
    sectionId: 'sec-core-ml',
    labelZh: '核心 ESOL / Tox21',
    labelEn: 'Core ESOL / Tox21',
  },
  {
    id: 'paretoMmp',
    sectionId: 'sec-sar-mmp',
    labelZh: '帕累托与 MMP ΔΔG',
    labelEn: 'Pareto & MMP ΔΔG',
  },
  {
    id: 'wetLabBatch',
    sectionId: 'sec-wetlab-batch',
    labelZh: '湿实验批量校准',
    labelEn: 'Wet-Lab Batch Cal.',
  },
  {
    id: 'pkPd',
    sectionId: 'sec-pk-clinical',
    labelZh: 'PK/PD 与剂量翻译',
    labelEn: 'PK/PD & Human Dose',
  },
  {
    id: 'safety',
    sectionId: 'sec-safety-pharm',
    labelZh: '心脏安全与 hERG',
    labelEn: 'Safety & hERG',
  },
];

export const DEFAULT_PINNED_MODULES: PinnableDashboardModuleId[] = [
  'targetMoa',
  'paretoMmp',
  'wetLabBatch',
];

export const PINNED_MODULES_STORAGE_KEY = 'wangcai_pinned_dashboard_modules_v128';

const VALID_IDS = new Set<string>(PINNABLE_DASHBOARD_MODULES.map((m) => m.id));

export function togglePinnedModule(
  current: PinnableDashboardModuleId[],
  targetId: PinnableDashboardModuleId
): PinnableDashboardModuleId[] {
  if (current.includes(targetId)) {
    return current.filter((id) => id !== targetId);
  }
  return [...current, targetId];
}

export function loadPinnedDashboardModules(): PinnableDashboardModuleId[] {
  try {
    const raw = window.localStorage.getItem(PINNED_MODULES_STORAGE_KEY);
    if (!raw) return DEFAULT_PINNED_MODULES;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return DEFAULT_PINNED_MODULES;
    const clean = parsed.filter(
      (id): id is PinnableDashboardModuleId => typeof id === 'string' && VALID_IDS.has(id)
    );
    return clean.length > 0 ? clean : DEFAULT_PINNED_MODULES;
  } catch {
    return DEFAULT_PINNED_MODULES;
  }
}

export function savePinnedDashboardModules(ids: PinnableDashboardModuleId[]): void {
  try {
    const unique = Array.from(new Set(ids)).filter((id) => VALID_IDS.has(id));
    window.localStorage.setItem(PINNED_MODULES_STORAGE_KEY, JSON.stringify(unique));
  } catch {
    // ignore storage errors
  }
}
