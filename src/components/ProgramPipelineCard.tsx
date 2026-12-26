import React, { useMemo, useState } from 'react';
import {
  Archive,
  Check,
  ChevronDown,
  ChevronUp,
  Cloud,
  Download,
  FileSpreadsheet,
  FlaskConical,
  GitBranch,
  HardDrive,
  Kanban,
  Plus,
  Save,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { V115_COPY } from '../i18n/v115Translations';
import {
  PIPELINE_DECISIONS,
  PIPELINE_STAGES,
  type PipelineDecision,
  type PipelineStage,
  type ProgramPipelineCandidate,
} from '../scientific/v115Engine';
import {
  buildPipelineChemistCsv,
  buildPipelineChemistSdf,
  parsePipelineProvenance,
  type PipelineProvenanceKind,
} from '../scientific/v137PlatformUpgrades';
import { analyzeMolecule } from '../scientific/smiles';
import { Molecule2DViewer } from './Molecule2DViewer';
import type { User } from '../firebase';

interface ProgramPipelineCardProps {
  items: ProgramPipelineCandidate[];
  user: User | null;
  onSignInGoogle: () => Promise<void>;
  onPromoteActiveLead?: () => Promise<void>;
  onLoadToWorkspace?: (item: ProgramPipelineCandidate) => void;
  onUpdateItem: (
    itemId: string,
    patch: {
      stage: PipelineStage;
      decision: PipelineDecision;
      reviewNote: string;
      programName: string;
    }
  ) => Promise<void>;
  onArchiveItem: (itemId: string) => Promise<void>;
}

const PROVENANCE_STYLES: Record<PipelineProvenanceKind, string> = {
  evolved: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  gemini_live: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  template_fallback: 'bg-amber-50 text-amber-800 border-amber-200',
  workspace: 'bg-slate-100 text-slate-700 border-slate-200',
};

const STAGE_STYLES: Record<PipelineStage, string> = {
  HIT: 'bg-slate-100 text-slate-800 border-slate-300',
  LEAD: 'bg-blue-50 text-blue-800 border-blue-200',
  PCC: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  PRE_IND: 'bg-emerald-50 text-emerald-800 border-emerald-200',
};

const DECISION_STYLES: Record<PipelineDecision, string> = {
  PENDING: 'bg-slate-100 text-slate-700 border-slate-200',
  GO: 'bg-emerald-600 text-white border-emerald-600',
  HOLD: 'bg-amber-500 text-white border-amber-500',
  KILL: 'bg-rose-600 text-white border-rose-600',
};

export const ProgramPipelineCard: React.FC<ProgramPipelineCardProps> = ({
  items,
  user,
  onSignInGoogle,
  onPromoteActiveLead,
  onLoadToWorkspace,
  onUpdateItem,
  onArchiveItem,
}) => {
  const { locale } = useI18n();
  const isEn = locale === 'en';
  const copy = V115_COPY[locale].programPipeline;

  const [stageFilter, setStageFilter] = useState<'ALL' | PipelineStage>('ALL');
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [savedItemId, setSavedItemId] = useState<string | null>(null);
  const [promotedToast, setPromotedToast] = useState(false);
  const [expandedLineageId, setExpandedLineageId] = useState<string | null>(null);
  const [exportToast, setExportToast] = useState<string | null>(null);

  const activeItems = useMemo(
    () => items.filter((it) => it.status === 'active'),
    [items]
  );

  const filteredItems = useMemo(
    () =>
      stageFilter === 'ALL'
        ? activeItems
        : activeItems.filter((it) => it.stage === stageFilter),
    [activeItems, stageFilter]
  );

  const stageCounts = useMemo(() => {
    const counts: Record<PipelineStage, number> = { HIT: 0, LEAD: 0, PCC: 0, PRE_IND: 0 };
    for (const it of activeItems) {
      counts[it.stage] += 1;
    }
    return counts;
  }, [activeItems]);

  const handlePromote = async () => {
    if (!onPromoteActiveLead) return;
    await onPromoteActiveLead();
    setPromotedToast(true);
    setTimeout(() => setPromotedToast(false), 2600);
  };

  const handleSaveNote = async (item: ProgramPipelineCandidate) => {
    const draft = noteDrafts[item.id] ?? item.reviewNote;
    await onUpdateItem(item.id, {
      stage: item.stage,
      decision: item.decision,
      reviewNote: draft,
      programName: item.programName,
    });
    setSavedItemId(item.id);
    setTimeout(() => setSavedItemId(null), 2000);
  };

  const triggerDownload = (content: string, filename: string, mime: string, label: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    setExportToast(label);
    setTimeout(() => setExportToast(null), 2600);
  };

  const handleExportSdfPack = () => {
    if (filteredItems.length === 0) return;
    const sdf = buildPipelineChemistSdf(filteredItems);
    const stamp = new Date().toISOString().slice(0, 10);
    triggerDownload(
      sdf,
      `Pipeline_Chemist_Pack_${stageFilter}_${stamp}.sdf`,
      'chemical/x-mdl-sdfile;charset=utf-8;',
      isEn ? `Exported ${filteredItems.length} molecules (SDF)` : `已导出 ${filteredItems.length} 个分子 SDF 交付库`
    );
  };

  const handleExportCsvPack = () => {
    if (filteredItems.length === 0) return;
    const csv = buildPipelineChemistCsv(filteredItems);
    const stamp = new Date().toISOString().slice(0, 10);
    triggerDownload(
      csv,
      `Pipeline_Synthesis_Manifest_${stageFilter}_${stamp}.csv`,
      'text/csv;charset=utf-8;',
      isEn ? `Exported ${filteredItems.length} rows (CSV)` : `已导出 ${filteredItems.length} 条合成清单 CSV`
    );
  };

  return (
    <section
      data-testid="program-pipeline-card"
      className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
    >
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Kanban className="w-4 h-4 text-blue-700" />
            <h2 className="text-base font-bold text-slate-900">{copy.title}</h2>
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-semibold ${
                user
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : 'bg-slate-100 text-slate-700 border-slate-200'
              }`}
            >
              {user ? <Cloud className="w-3 h-3" /> : <HardDrive className="w-3 h-3" />}
              <span>{user ? copy.cloudBadge : copy.localBadge}</span>
            </span>
            {exportToast && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-semibold">
                <Check className="w-3 h-3" />
                <span>{exportToast}</span>
              </span>
            )}
          </div>
          <p className="text-xs text-slate-600 mt-1">{copy.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {filteredItems.length > 0 && (
            <>
              <button
                type="button"
                data-testid="pipeline-export-sdf-btn"
                onClick={handleExportSdfPack}
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-semibold bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-indigo-600" />
                <span>{isEn ? 'Export SDF Pack' : '导出 SDF 分子库'}</span>
              </button>
              <button
                type="button"
                data-testid="pipeline-export-csv-btn"
                onClick={handleExportCsvPack}
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-semibold bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 transition-colors cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                <span>{isEn ? 'Synthesis CSV' : '导出合成清单 CSV'}</span>
              </button>
            </>
          )}
          {!user && (
            <button
              type="button"
              onClick={() => void onSignInGoogle()}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg text-xs font-semibold bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 transition-colors cursor-pointer"
            >
              <Cloud className="w-3.5 h-3.5 text-blue-700" />
              <span>Google Sync</span>
            </button>
          )}
          {onPromoteActiveLead && (
            <button
              type="button"
              data-testid="promote-active-lead-btn"
              onClick={() => void handlePromote()}
              className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-lg text-xs font-semibold bg-blue-700 hover:bg-blue-800 text-white transition-colors cursor-pointer"
            >
              {promotedToast ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
              <span>{promotedToast ? copy.promotedToast : copy.promoteActiveBtn}</span>
            </button>
          )}
        </div>
      </div>

      {/* Stage Filter Strip (Hit -> Lead -> PCC -> Pre-IND) */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          data-testid="pipeline-filter-ALL"
          onClick={() => setStageFilter('ALL')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
            stageFilter === 'ALL'
              ? 'bg-slate-900 text-white border-slate-900'
              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
          }`}
        >
          {copy.filterAll} ({activeItems.length})
        </button>
        {PIPELINE_STAGES.map((st) => (
          <button
            key={st}
            type="button"
            data-testid={`pipeline-filter-${st}`}
            onClick={() => setStageFilter(st)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold font-mono border transition-colors cursor-pointer ${
              stageFilter === st
                ? 'bg-blue-700 text-white border-blue-700'
                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
            }`}
          >
            {st} ({stageCounts[st]})
          </button>
        ))}
      </div>

      {/* Pipeline Candidate Cards */}
      {filteredItems.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-xs text-slate-600">
          {copy.emptyState}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {filteredItems.map((item) => {
            const draftNote = noteDrafts[item.id] ?? item.reviewNote;
            const prov = parsePipelineProvenance(item);
            const isExpanded = expandedLineageId === item.id;
            return (
              <div
                key={item.id}
                data-testid={`pipeline-item-${item.id}`}
                className="rounded-lg border border-slate-200 bg-slate-50/50 p-3.5 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-900 text-white">
                        {item.targetSymbol}
                      </span>
                      <span className="text-xs font-bold text-slate-900">{item.moleculeName}</span>
                      <span
                        data-testid={`pipeline-provenance-badge-${item.id}`}
                        className={`px-1.5 py-0.5 rounded border font-mono text-[10px] font-semibold ${PROVENANCE_STYLES[prov.sourceKind]}`}
                      >
                        {isEn ? prov.badgeLabelEn : prov.badgeLabelZh}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">{item.programName}</div>
                    {(prov.deltaMpoLabel || prov.fihDeltaLabel || prov.safetyLabel || prov.ftoLabel) && (
                      <div className="flex flex-wrap items-center gap-1.5 mt-1.5 text-[10px] font-mono">
                        {prov.parentName && (
                          <span className="px-1.5 py-0.5 rounded bg-white border border-slate-200 text-slate-600">
                            R0: {prov.parentName}
                          </span>
                        )}
                        {prov.deltaMpoLabel && (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold">
                            {prov.deltaMpoLabel}
                          </span>
                        )}
                        {prov.fihDeltaLabel && (
                          <span className="px-1.5 py-0.5 rounded bg-blue-50 border border-blue-200 text-blue-800">
                            {prov.fihDeltaLabel}
                          </span>
                        )}
                        {prov.safetyLabel && (
                          <span className="px-1.5 py-0.5 rounded bg-teal-50 border border-teal-200 text-teal-800">
                            {prov.safetyLabel}
                          </span>
                        )}
                        {prov.ftoLabel && (
                          <span className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-700">
                            {prov.ftoLabel}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className={`px-2 py-0.5 rounded border font-mono text-[10px] font-bold ${STAGE_STYLES[item.stage]}`}>
                      {item.stage}
                    </span>
                    <span className={`px-2 py-0.5 rounded border font-mono text-[10px] font-bold ${DECISION_STYLES[item.decision]}`}>
                      {item.decision}
                    </span>
                  </div>
                </div>

                {/* Key Dry-Lab KPIs */}
                <div className="grid grid-cols-4 gap-2 text-[11px] font-mono bg-white border border-slate-200 rounded-md px-2.5 py-1.5">
                  <div>
                    <div className="text-[9px] text-slate-500">MPO</div>
                    <div className="font-bold text-slate-900">{item.mpoScore.toFixed(1)}</div>
                  </div>
                  <div>
                    <div className="text-[9px] text-slate-500">FIH QD</div>
                    <div className="font-bold text-slate-900">{item.fihDoseMg} mg</div>
                  </div>
                  <div>
                    <div className="text-[9px] text-slate-500">LogD7.4</div>
                    <div className="font-bold text-slate-900">{item.logD74.toFixed(2)}</div>
                  </div>
                  <div>
                    <div className="text-[9px] text-slate-500">BCS</div>
                    <div className="font-bold text-teal-800">{item.bcsClass}</div>
                  </div>
                </div>

                {/* Action Strip: Load into Workspace + Collapsible Structure / R0->Rk Lineage */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    data-testid={`pipeline-lineage-toggle-${item.id}`}
                    onClick={() => setExpandedLineageId(isExpanded ? null : item.id)}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-medium text-slate-700 cursor-pointer"
                  >
                    <GitBranch className="w-3 h-3 text-indigo-600" />
                    <span>
                      {prov.parentSmiles
                        ? isEn
                          ? `Compare R0 → R${prov.evolvedRound ?? 1} Structure`
                          : `展开 R0 → R${prov.evolvedRound ?? 1} 结构对照`
                        : isEn
                          ? 'Inspect 2D Structure & SMILES'
                          : '查看 2D 结构与 SMILES'}
                    </span>
                    {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                  </button>

                  {onLoadToWorkspace && (
                    <button
                      type="button"
                      data-testid={`pipeline-load-workspace-${item.id}`}
                      onClick={() => onLoadToWorkspace(item)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-blue-50 hover:bg-blue-100 border border-blue-200 text-[11px] font-semibold text-blue-800 transition-colors cursor-pointer"
                    >
                      <FlaskConical className="w-3 h-3" />
                      <span>{isEn ? 'Load into Workspace' : '载入工作台深度评估'}</span>
                    </button>
                  )}
                </div>

                {isExpanded && (() => {
                  const promotedParsed = analyzeMolecule(item.smiles);
                  const parentParsed = prov.parentSmiles ? analyzeMolecule(prov.parentSmiles) : null;
                  return (
                    <div
                      data-testid={`pipeline-lineage-drawer-${item.id}`}
                      className="rounded-lg border border-indigo-200/80 bg-white p-3 space-y-2"
                    >
                      {prov.parentSmiles && parentParsed?.success ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div className="rounded-md border border-slate-200 bg-slate-50/70 p-2 space-y-1">
                            <div className="text-[10px] font-mono font-semibold text-slate-600">
                              {isEn
                                ? `Baseline R0: ${prov.parentName ?? 'Parent'}`
                                : `基线 R0：${prov.parentName ?? '母核'}`}
                            </div>
                            <Molecule2DViewer
                              graph={parentParsed.graph}
                              formula={parentParsed.descriptors.formula}
                              compact
                              heightClass="h-[140px]"
                            />
                            <div className="font-mono text-[9.5px] text-slate-500 break-all">
                              {prov.parentSmiles}
                            </div>
                          </div>
                          <div className="rounded-md border border-indigo-200 bg-indigo-50/40 p-2 space-y-1">
                            <div className="text-[10px] font-mono font-semibold text-indigo-800">
                              {isEn
                                ? `Promoted R${prov.evolvedRound ?? 1}: ${item.moleculeName}`
                                : `入库进化分子：${item.moleculeName}`}
                            </div>
                            {promotedParsed.success && (
                              <Molecule2DViewer
                                graph={promotedParsed.graph}
                                formula={promotedParsed.descriptors.formula}
                                compact
                                heightClass="h-[140px]"
                              />
                            )}
                            <div className="font-mono text-[9.5px] text-indigo-900 break-all">
                              {item.smiles}
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {promotedParsed.success && (
                            <Molecule2DViewer
                              graph={promotedParsed.graph}
                              formula={promotedParsed.descriptors.formula}
                              compact
                              heightClass="h-[150px]"
                            />
                          )}
                          <div className="text-[10px] font-mono text-slate-600 break-all">
                            <span className="font-semibold text-slate-800 mr-1.5">Canonical SMILES:</span>
                            {item.smiles}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* Stage & Go/Hold/Kill Controls */}
                <div className="grid grid-cols-2 gap-2">
                  <label className="block text-[10px] font-semibold text-slate-600">
                    <span>{copy.stageLabel}</span>
                    <select
                      aria-label={`${copy.stageLabel} ${item.moleculeName}`}
                      data-testid={`pipeline-stage-select-${item.id}`}
                      value={item.stage}
                      onChange={(e) =>
                        void onUpdateItem(item.id, {
                          stage: e.target.value as PipelineStage,
                          decision: item.decision,
                          reviewNote: draftNote,
                          programName: item.programName,
                        })
                      }
                      className="mt-1 w-full h-8 px-2 rounded-md border border-slate-300 bg-white text-xs font-mono text-slate-900"
                    >
                      {PIPELINE_STAGES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block text-[10px] font-semibold text-slate-600">
                    <span>{copy.decisionLabel}</span>
                    <select
                      aria-label={`${copy.decisionLabel} ${item.moleculeName}`}
                      data-testid={`pipeline-decision-select-${item.id}`}
                      value={item.decision}
                      onChange={(e) =>
                        void onUpdateItem(item.id, {
                          stage: item.stage,
                          decision: e.target.value as PipelineDecision,
                          reviewNote: draftNote,
                          programName: item.programName,
                        })
                      }
                      className="mt-1 w-full h-8 px-2 rounded-md border border-slate-300 bg-white text-xs font-mono text-slate-900"
                    >
                      {PIPELINE_DECISIONS.map((dec) => (
                        <option key={dec} value={dec}>
                          {dec}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                {/* Review Note Input & Save/Archive */}
                <div className="space-y-1.5">
                  <textarea
                    rows={2}
                    maxLength={600}
                    aria-label={`${copy.reviewNotePlaceholder} ${item.moleculeName}`}
                    data-testid={`pipeline-note-${item.id}`}
                    value={draftNote}
                    onChange={(e) =>
                      setNoteDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))
                    }
                    placeholder={copy.reviewNotePlaceholder}
                    className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] text-slate-500 truncate">
                      {item.reviewerEmail} · {item.updatedAtIso.slice(0, 10)}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        data-testid={`pipeline-save-note-${item.id}`}
                        onClick={() => void handleSaveNote(item)}
                        className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md text-[11px] font-semibold bg-slate-900 hover:bg-slate-800 text-white cursor-pointer"
                      >
                        {savedItemId === item.id ? (
                          <Check className="w-3 h-3 text-emerald-400" />
                        ) : (
                          <Save className="w-3 h-3" />
                        )}
                        <span>{savedItemId === item.id ? copy.savedNoteToast : copy.saveNoteBtn}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void onArchiveItem(item.id)}
                        className="inline-flex items-center gap-1 h-7 px-2 rounded-md text-[11px] font-medium bg-white hover:bg-rose-50 text-slate-600 hover:text-rose-700 border border-slate-200 cursor-pointer"
                      >
                        <Archive className="w-3 h-3" />
                        <span>{copy.archiveBtn}</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Compact SAR Decision Matrix Summary */}
      {activeItems.length > 0 && (
        <div className="pt-2 border-t border-slate-100 space-y-2">
          <div className="text-xs font-semibold text-slate-800">{copy.matrixTitle}</div>
          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table
              data-testid="pipeline-sar-matrix"
              className="w-full text-left border-collapse text-xs"
            >
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] text-slate-500">
                <tr>
                  <th className="py-2 px-3">Program / Lead</th>
                  <th className="py-2 px-2">Target</th>
                  <th className="py-2 px-2">Stage</th>
                  <th className="py-2 px-2">Gate</th>
                  <th className="py-2 px-2 text-right">MPO</th>
                  <th className="py-2 px-2 text-right">FIH QD</th>
                  <th className="py-2 px-2 text-right">LogD7.4</th>
                  <th className="py-2 px-3 text-right">BCS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activeItems.map((it) => (
                  <tr key={`mat-${it.id}`} className="hover:bg-slate-50/70">
                    <td className="py-2 px-3">
                      <div className="font-semibold text-slate-900">{it.moleculeName}</div>
                      <div className="text-[10px] text-slate-500">{it.programName}</div>
                    </td>
                    <td className="py-2 px-2 font-mono font-semibold text-slate-700">{it.targetSymbol}</td>
                    <td className="py-2 px-2">
                      <span className={`px-1.5 py-0.5 rounded border font-mono text-[10px] font-semibold ${STAGE_STYLES[it.stage]}`}>
                        {it.stage}
                      </span>
                    </td>
                    <td className="py-2 px-2">
                      <span className={`px-1.5 py-0.5 rounded border font-mono text-[10px] font-semibold ${DECISION_STYLES[it.decision]}`}>
                        {it.decision}
                      </span>
                    </td>
                    <td className="py-2 px-2 text-right font-mono font-bold text-slate-900">
                      {it.mpoScore.toFixed(1)}
                    </td>
                    <td className="py-2 px-2 text-right font-mono text-slate-700">{it.fihDoseMg} mg</td>
                    <td className="py-2 px-2 text-right font-mono text-slate-700">{it.logD74.toFixed(2)}</td>
                    <td className="py-2 px-3 text-right font-mono font-semibold text-teal-800">{it.bcsClass}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
};
