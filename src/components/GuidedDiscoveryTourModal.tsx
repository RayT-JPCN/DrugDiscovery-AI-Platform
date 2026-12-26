import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Box,
  CheckCircle2,
  Compass,
  FlaskConical,
  GitBranch,
  Kanban,
  Sparkles,
  X,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import type { NavigationTab } from '../scientific/types';

export interface GuidedTourStep {
  stepNumber: number;
  targetTab: NavigationTab;
  scrollElementId?: string;
  durationLabel: string;
  titleZh: string;
  titleEn: string;
  descZh: string;
  descEn: string;
  highlightsZh: string[];
  highlightsEn: string[];
  icon: 'workspace' | 'predictions' | 'docking' | 'explorer' | 'history';
}

const TOUR_STEPS: GuidedTourStep[] = [
  {
    stepNumber: 1,
    targetTab: 'workspace',
    durationLabel: '0–12s',
    titleZh: '第一步：靶点建模、脱盐清洗与 AI 副驾驶调度',
    titleEn: 'Step 1: Target Setup, Library Sanitization & AI Copilot',
    descZh:
      '在研究工作台选定临床靶点（如 GCK / EGFR / KRAS），使用「清洗脱盐」自动剔除 .Cl/.TFA 盐离子、重复结构与 12 类 PAINS 警示，或唤出「AI 副驾驶」用自然语言一键执行筛选与雷达对比。',
    descEn:
      'Select a target (GCK / EGFR / KRAS), strip salts & PAINS alerts via Batch Sanitizer, or launch MedChem AI Copilot to execute filters and comparisons with natural language.',
    highlightsZh: ['支持 300–500 条 SMILES 虚拟高通量筛选', '自动去除盐/溶剂与 PAINS 假阳性结构'],
    highlightsEn: ['Supports 300–500 SMILES virtual HTS', 'Auto salt stripping & 12 PAINS/Brenk alerts'],
    icon: 'workspace',
  },
  {
    stepNumber: 2,
    targetTab: 'predictions',
    scrollElementId: 'sec-wetlab-batch',
    durationLabel: '12–26s',
    titleZh: '第二步：帕累托前沿 / MMP ΔΔG 与湿实验批量自校准',
    titleEn: 'Step 2: Pareto Frontier / MMP ΔΔG & Wet-Lab Self-Calibration',
    descZh:
      '在性质预测页通过「我的置顶看板」聚焦核心指标：利用 6 轴帕累托前沿与 MMP ΔΔG 一键嫁接优势基团，并导入 CRO 湿实验 CSV 回传表计算 Pred vs Obs 相关性，一键修正全池预测偏置。',
    descEn:
      'Pin core cards to declutter the dashboard, graft winning MMP R-groups from the 6-axis Pareto Frontier, and import CRO wet-lab CSVs to bias-calibrate the entire pool.',
    highlightsZh: ['一键全池偏置重校准（R² / RMSE / Spearman ρ）', '自定义星标置顶 + 核心聚焦视图减负'],
    highlightsEn: ['Full-pool bias recalibration (R² / RMSE / ρ)', 'Custom Pinned Deck & Concise Focus toggle'],
    icon: 'predictions',
  },
  {
    stepNumber: 3,
    targetTab: 'docking',
    durationLabel: '26–38s',
    titleZh: '第三步：实时拉取 RCSB PDB 与双配体 3D 口袋叠合',
    titleEn: 'Step 3: Live RCSB PDB Fetch & Dual-Ligand 3D Overlay',
    descZh:
      '输入任意 4 位 PDB 编号（如 4IXC / 1M17）或拖入本地 .pdb / .sdf 文件，在三维结合口袋内同时叠合对比双配体氢键与空间占据，并一键导出 PyMOL (.pml) 或高清 3D PNG 快照。',
    descEn:
      'Fetch any 4-char RCSB PDB crystal structure or drop local .pdb/.sdf files to overlay two ligands simultaneously inside the binding pocket and export PyMOL or HD PNG snapshots.',
    highlightsZh: ['实时 RCSB PDB 骨架拉取 + 本地 .pdb/.sdf 上传', '双配体同口袋叠合 + 一键高清 PNG 导出'],
    highlightsEn: ['Live RCSB PDB fetch + local .pdb/.sdf upload', 'Dual-ligand overlay + HD 3D PNG snapshot'],
    icon: 'docking',
  },
  {
    stepNumber: 4,
    targetTab: 'explorer',
    scrollElementId: 'retrosynthesis-tree-section',
    durationLabel: '38–50s',
    titleZh: '第四步：2D 画板改构、FTO 查新与逆合成 CRO 下单',
    titleEn: 'Step 4: 2D Sketcher, Live FTO Lookup & Retrosynthesis Tree',
    descZh:
      '在分子探索器进行原子级 2D 改构与 ChEMBL/PubChem 实时相似结构 FTO 查新，随后查看 3 条多步逆合成断键路线树与商用砌块报价，一键导出 CRO 合成委托单并推入 DMTA 看板 MAKE 列。',
    descEn:
      'Edit atoms in the 2D Sketcher, check live ChEMBL/PubChem FTO novelty, inspect 3 multi-step retrosynthesis routes with vendor quotes, and push a CRO order straight to DMTA [MAKE].',
    highlightsZh: ['3 条备选多步逆合成树 + 商用砌块单价与交期', '一键导出 CRO CSV 并直推 DMTA Make 列'],
    highlightsEn: ['3 multi-step disconnection routes & BB quotes', '1-click CRO CSV export & DMTA MAKE push'],
    icon: 'explorer',
  },
  {
    stepNumber: 5,
    targetTab: 'history',
    scrollElementId: 'dmta-kanban-section',
    durationLabel: '50–60s',
    titleZh: '第五步：多角色批注与 DMTA 四阶段云端研发看板闭环',
    titleEn: 'Step 5: Multi-Role Review Comments & DMTA Cloud Kanban Loop',
    descZh:
      '在历史对比页查看已推送至 Design → Make → Test → Analyze 四阶段的候选分子卡片，支持药化/DMPK/毒理/生物学分角色批注与云端持久化，完成从虚拟筛选到湿实验的研发闭环。',
    descEn:
      'Track candidates across Design → Make → Test → Analyze columns with role-tagged MedChem/DMPK/Tox/Biology comments and Firestore cloud persistence.',
    highlightsZh: ['Design / Make / Test / Analyze 四阶段流转', 'Firestore 账号隔离云端同步 + 团队评审记录'],
    highlightsEn: ['4-stage DMTA card progression & status tags', 'Firestore-synced multi-role review threads'],
    icon: 'history',
  },
];

interface GuidedDiscoveryTourModalProps {
  open: boolean;
  onClose: () => void;
  onNavigateTab: (tab: NavigationTab) => void;
}

export const GuidedDiscoveryTourModal: React.FC<GuidedDiscoveryTourModalProps> = ({
  open,
  onClose,
  onNavigateTab,
}) => {
  const { locale } = useI18n();
  const isEn = locale === 'en';
  const [stepIdx, setStepIdx] = useState<number>(0);

  const currentStep = TOUR_STEPS[stepIdx] ?? TOUR_STEPS[0];

  useEffect(() => {
    if (!open) return;
    onNavigateTab(currentStep.targetTab);
    if (currentStep.scrollElementId) {
      const targetId = currentStep.scrollElementId;
      const timer = window.setTimeout(() => {
        const el = document.getElementById(targetId);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 280);
      return () => window.clearTimeout(timer);
    }
  }, [open, stepIdx]);

  if (!open) return null;

  const renderIcon = (kind: GuidedTourStep['icon']) => {
    switch (kind) {
      case 'workspace':
        return <Sparkles className="w-4 h-4 text-blue-600" />;
      case 'predictions':
        return <FlaskConical className="w-4 h-4 text-emerald-600" />;
      case 'docking':
        return <Box className="w-4 h-4 text-cyan-600" />;
      case 'explorer':
        return <GitBranch className="w-4 h-4 text-indigo-600" />;
      case 'history':
        return <Kanban className="w-4 h-4 text-amber-600" />;
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-label={isEn ? '60-Second Guided Discovery Tour' : '60 秒新药研发全流程导览'}
      data-testid="guided-tour-modal"
      className="fixed bottom-4 right-4 left-4 sm:left-auto sm:w-[440px] z-50 bg-white border border-slate-300 rounded-2xl shadow-2xl overflow-hidden"
    >
      {/* Top Bar */}
      <div className="bg-slate-900 text-white px-4 py-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Compass className="w-4 h-4 text-sky-400 shrink-0" />
          <span className="text-xs font-semibold truncate">
            {isEn ? '60s Guided Discovery Tour' : '60 秒新药研发闭环导览'}
          </span>
          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-sky-300 shrink-0">
            {stepIdx + 1} / {TOUR_STEPS.length} · {currentStep.durationLabel}
          </span>
        </div>
        <button
          type="button"
          data-testid="guided-tour-close-btn"
          onClick={onClose}
          aria-label={isEn ? 'Close tour' : '关闭导览'}
          className="p-1 rounded hover:bg-slate-800 text-slate-300 hover:text-white cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Progress Bar */}
      <div className="h-1 bg-slate-100 flex">
        {TOUR_STEPS.map((s, idx) => (
          <div
            key={s.stepNumber}
            className={`flex-1 transition-colors ${
              idx <= stepIdx ? 'bg-blue-600' : 'bg-slate-200'
            }`}
          />
        ))}
      </div>

      {/* Step Content */}
      <div className="p-4 space-y-3">
        <div className="flex items-center gap-2">
          <span className="w-7 h-7 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0">
            {renderIcon(currentStep.icon)}
          </span>
          <h3 className="text-sm font-bold text-slate-900 leading-snug">
            {isEn ? currentStep.titleEn : currentStep.titleZh}
          </h3>
        </div>

        <p className="text-xs text-slate-600 leading-relaxed">
          {isEn ? currentStep.descEn : currentStep.descZh}
        </p>

        <div className="space-y-1.5 bg-slate-50 border border-slate-200/80 rounded-lg p-2.5">
          {(isEn ? currentStep.highlightsEn : currentStep.highlightsZh).map((h, i) => (
            <div key={i} className="flex items-center gap-1.5 text-[11px] font-medium text-slate-700">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>{h}</span>
            </div>
          ))}
        </div>

        {/* Navigation Footer */}
        <div className="flex items-center justify-between pt-2 border-t border-slate-100">
          <button
            type="button"
            data-testid="guided-tour-prev-btn"
            disabled={stepIdx === 0}
            onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            {isEn ? 'Back' : '上一步'}
          </button>

          <div className="flex items-center gap-1">
            {TOUR_STEPS.map((s, idx) => (
              <button
                key={s.stepNumber}
                type="button"
                aria-label={`Step ${s.stepNumber}`}
                onClick={() => setStepIdx(idx)}
                className={`w-2 h-2 rounded-full cursor-pointer transition-all ${
                  idx === stepIdx ? 'bg-blue-600 w-4' : 'bg-slate-300 hover:bg-slate-400'
                }`}
              />
            ))}
          </div>

          {stepIdx < TOUR_STEPS.length - 1 ? (
            <button
              type="button"
              data-testid="guided-tour-next-btn"
              onClick={() => setStepIdx((i) => Math.min(TOUR_STEPS.length - 1, i + 1))}
              className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-xs font-semibold text-white cursor-pointer"
            >
              {isEn ? 'Next' : '下一步'}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              data-testid="guided-tour-finish-btn"
              onClick={onClose}
              className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-xs font-semibold text-white cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              {isEn ? 'Finish Tour' : '完成导览'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
