import React, { useMemo, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileArchive,
  FileText,
  Fingerprint,
  ShieldAlert,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import {
  buildConfidenceBadges,
  buildOfficialResearchBundleJson,
  buildRankingConsistencyReport,
  buildReproducibilityManifest,
  buildStandardizedExportFilename,
  renderOfficialSummaryPngDataUrl,
  type WetLabExperimentDesignPlan,
} from '../scientific/v129ReliabilityEngine';
import type { CandidateEvaluation, ProteinTarget } from '../scientific/types';

interface ReproducibilityTrustBarProps {
  target: ProteinTarget;
  evaluations: CandidateEvaluation[];
  stageSlug: string;
  stageDisplayLabel: string;
  titleForExport: string;
  af3IpTm?: number;
  dockingDeltaG?: number;
  wetLabPlan?: WetLabExperimentDesignPlan | null;
  tppRuleProfile?: { id: string; name: string; version: string };
  onOpenPdfPrint?: () => void;
}

export const ReproducibilityTrustBar: React.FC<ReproducibilityTrustBarProps> = ({
  target,
  evaluations,
  stageSlug,
  stageDisplayLabel,
  titleForExport,
  af3IpTm,
  dockingDeltaG,
  wetLabPlan,
  tppRuleProfile,
  onOpenPdfPrint,
}) => {
  const { locale } = useI18n();
  const isEn = locale === 'en';
  const [manifestExpanded, setManifestExpanded] = useState(false);
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const manifest = useMemo(
    () =>
      buildReproducibilityManifest({
        target,
        stageLabel: stageDisplayLabel,
        smilesList: evaluations.map((e) => e.smiles),
        tppRuleProfile,
      }),
    [target, stageDisplayLabel, evaluations, tppRuleProfile]
  );

  const leadEval = evaluations[0] ?? null;
  const confidenceBadges = useMemo(
    () =>
      leadEval
        ? buildConfidenceBadges({
            evaluation: leadEval,
            target,
            af3IpTm,
            dockingDeltaG,
          })
        : [],
    [leadEval, target, af3IpTm, dockingDeltaG]
  );

  const rankingReport = useMemo(
    () => buildRankingConsistencyReport(evaluations, target.symbol),
    [evaluations, target.symbol]
  );

  const handleExportOfficialPng = () => {
    const dataUrl = renderOfficialSummaryPngDataUrl({
      title: titleForExport,
      target,
      stageLabel: stageDisplayLabel,
      evaluations,
      manifest,
      rankingReport,
      confidenceBadges,
    });
    if (!dataUrl) return;
    const filename = buildStandardizedExportFilename(target.symbol, stageSlug, 'png');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = filename;
    a.click();
    setExportNotice(
      isEn
        ? `Exported official summary PNG: ${filename}`
        : `已一键导出官方高清摘要图：${filename}`
    );
    window.setTimeout(() => setExportNotice(null), 4000);
  };

  const handleExportOfficialBundle = () => {
    const json = buildOfficialResearchBundleJson({
      target,
      stageLabel: stageDisplayLabel,
      evaluations,
      rankingConsistency: rankingReport,
      wetLabPlan,
      tppRuleProfile,
    });
    const filename = buildStandardizedExportFilename(target.symbol, `${stageSlug}_Bundle`, 'json');
    const blob = new Blob([json], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    setExportNotice(
      isEn
        ? `Packaged official research bundle: ${filename}`
        : `已按规范命名打包导出：${filename}`
    );
    window.setTimeout(() => setExportNotice(null), 4000);
  };

  const samplePackName = buildStandardizedExportFilename(target.symbol, stageSlug, 'png');

  return (
    <section
      data-testid="reproducibility-trust-bar"
      className="bg-white border border-slate-200 rounded-xl p-4 space-y-3"
    >
      {/* Top Row: Official Standardized Export Actions + Reproducibility ID */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Fingerprint className="w-4 h-4 text-blue-700 shrink-0" />
            <span className="text-xs font-bold text-slate-900">
              {isEn
                ? 'Reproducibility Manifest & Prediction Confidence'
                : '可复现清单与关键预测可信度标签'}
            </span>
            <span
              data-testid="reproducibility-manifest-id"
              className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 font-mono text-[10px] font-semibold text-slate-700"
            >
              {manifest.platformVersion} · {manifest.manifestId}
            </span>
            {manifest.tppRuleProfile && (
              <span
                data-testid="manifest-tpp-rule-badge"
                className="px-2 py-0.5 rounded bg-blue-50 border border-blue-200 font-mono text-[10px] font-semibold text-blue-800"
              >
                TPP: {manifest.tppRuleProfile.name} ({manifest.tppRuleProfile.version})
              </span>
            )}
            <button
              type="button"
              data-testid="toggle-manifest-details-btn"
              onClick={() => setManifestExpanded((v) => !v)}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-700 hover:underline cursor-pointer"
            >
              <span>{manifestExpanded ? (isEn ? 'Hide Manifest' : '收起清单') : isEn ? 'Manifest Details' : '展开可复现清单'}</span>
              {manifestExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            </button>
          </div>
          <p className="text-[11px] text-slate-500 font-mono">
            {isEn ? 'Standard Export Naming:' : '官方打包命名规范：'} {samplePackName.replace(/\.png$/, '.*')} ·{' '}
            {manifest.generatedAtIso.slice(0, 19).replace('T', ' ')} UTC
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            data-testid="export-official-png-btn"
            onClick={handleExportOfficialPng}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors"
          >
            <Camera className="w-3.5 h-3.5 text-sky-300" />
            <span>{isEn ? 'Official PNG' : '官方 PNG 一键导出'}</span>
          </button>
          <button
            type="button"
            data-testid="export-official-bundle-btn"
            onClick={handleExportOfficialBundle}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors"
          >
            <FileArchive className="w-3.5 h-3.5" />
            <span>{isEn ? 'Package Bundle' : '一键打包导出'}</span>
          </button>
          {onOpenPdfPrint && (
            <button
              type="button"
              data-testid="export-official-pdf-btn"
              onClick={onOpenPdfPrint}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 text-xs font-medium cursor-pointer whitespace-nowrap transition-colors"
            >
              <FileText className="w-3.5 h-3.5 text-slate-500" />
              <span>{isEn ? 'PDF / Print' : 'PDF 报告'}</span>
            </button>
          )}
        </div>
      </div>

      {exportNotice && (
        <div
          data-testid="official-export-toast"
          className="flex items-center gap-2 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md px-3 py-2"
        >
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span className="font-mono">{exportNotice}</span>
        </div>
      )}

      {/* Confidence / Trust Badges Grid */}
      {confidenceBadges.length > 0 && (
        <div
          data-testid="confidence-badges-grid"
          className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2.5"
        >
          {confidenceBadges.map((badge) => {
            const borderCls =
              badge.tier === 'HIGH'
                ? 'border-emerald-200 bg-emerald-50/40'
                : badge.tier === 'MODERATE'
                  ? 'border-blue-200 bg-blue-50/40'
                  : 'border-amber-200 bg-amber-50/50';
            const valueCls =
              badge.tier === 'HIGH'
                ? 'text-emerald-800'
                : badge.tier === 'MODERATE'
                  ? 'text-blue-800'
                  : 'text-amber-900';
            return (
              <div
                key={badge.id}
                data-testid={`confidence-badge-${badge.id}`}
                className={`rounded-lg border px-3 py-2 space-y-0.5 ${borderCls}`}
              >
                <div className="flex items-center justify-between gap-1 text-[10px] font-semibold text-slate-600">
                  <span>{isEn ? badge.labelEn : badge.labelZh}</span>
                  {badge.tier === 'REQUIRES_VALIDATION' && (
                    <ShieldAlert className="w-3 h-3 text-amber-600 shrink-0" />
                  )}
                </div>
                <div className={`font-mono text-xs font-bold ${valueCls}`}>
                  {badge.valueText}
                </div>
                <div className="text-[10px] text-slate-600 leading-snug">
                  {isEn ? badge.caveatEn : badge.caveatZh}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Collapsible Full Reproducibility Manifest */}
      {manifestExpanded && (
        <div
          data-testid="reproducibility-manifest-details"
          className="bg-slate-50 border border-slate-200 rounded-lg p-3 grid grid-cols-1 md:grid-cols-3 gap-2.5 text-[11px] font-mono"
        >
          <div>
            <div className="text-[10px] text-slate-500">Platform / Input Fingerprint</div>
            <div className="text-slate-900 font-semibold">
              {manifest.platformVersion} · {manifest.inputFingerprint}
            </div>
            <div className="text-slate-600">
              {manifest.targetSymbol} · UniProt {manifest.targetUniprot} · PDB {manifest.targetPdb}
            </div>
          </div>
          <div>
            <div className="text-[10px] text-slate-500">Core ML & Kinetics Models</div>
            <div className="text-slate-800">{manifest.modelVersions.physchem}</div>
            <div className="text-slate-800">
              {manifest.modelVersions.esolSolubility} · {manifest.modelVersions.tox21Gnn}
            </div>
          </div>
          <div>
            <div className="text-[10px] text-slate-500">Structure & Docking Calibration</div>
            <div className="text-slate-800">{manifest.modelVersions.moaKinetics}</div>
            <div className="text-slate-800">
              {manifest.modelVersions.dockingProxy} · {manifest.modelVersions.structureConfidence}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
