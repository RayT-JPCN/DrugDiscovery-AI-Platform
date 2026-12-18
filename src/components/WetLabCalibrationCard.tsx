import React, { useMemo, useRef, useState } from 'react';
import {
  Beaker,
  Database,
  ExternalLink,
  FileSpreadsheet,
  Loader2,
  RefreshCw,
  RotateCcw,
  Sparkles,
  TrendingUp,
  Upload,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { V17_TRANSLATIONS } from '../i18n/v17Translations';
import { localizeCandidateName } from '../i18n/localizedDatasets';
import {
  buildSampleWetLabCsv,
  computeCalibrationAnalytics,
  computeWetLabCalibration,
  parseWetLabAssayCsv,
  type WetLabMeasurement,
} from '../scientific/dmtaEngine';
import {
  mapChemblRecordsToWetLab,
  type LiveChemblRecord,
} from '../scientific/externalBioService';
import type { CandidateEvaluation, ProteinTarget } from '../scientific/types';

interface WetLabCalibrationCardProps {
  evaluations: CandidateEvaluation[];
  target: ProteinTarget;
  selectedMoleculeId: string;
  onSelectMolecule: (moleculeId: string) => void;
  measurements: WetLabMeasurement[];
  onUpdateMeasurements: (next: WetLabMeasurement[]) => void;
}

export const WetLabCalibrationCard: React.FC<WetLabCalibrationCardProps> = ({
  evaluations,
  target,
  selectedMoleculeId,
  onSelectMolecule,
  measurements,
  onUpdateMeasurements,
}) => {
  const { locale } = useI18n();
  const wl = V17_TRANSLATIONS[locale].wetLab;

  const [targetMolId, setTargetMolId] = useState<string>(evaluations[0]?.moleculeId ?? '');
  const [kiInput, setKiInput] = useState<string>('');
  const [logSInput, setLogSInput] = useState<string>('');
  const [toxInput, setToxInput] = useState<string>('');
  const [roundInput, setRoundInput] = useState<number>(1);
  const [showCsvDrawer, setShowCsvDrawer] = useState<boolean>(false);
  const [csvText, setCsvText] = useState<string>('');
  const [csvStatus, setCsvStatus] = useState<string | null>(null);
  const [showAllRows, setShowAllRows] = useState<boolean>(false);
  const [chemblLoading, setChemblLoading] = useState<boolean>(false);
  const [chemblRecords, setChemblRecords] = useState<LiveChemblRecord[]>([]);
  const [chemblSourceMode, setChemblSourceMode] = useState<'live' | 'fallback_cache' | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const effectiveMolId = evaluations.some((e) => e.moleculeId === targetMolId)
    ? targetMolId
    : evaluations[0]?.moleculeId ?? '';

  const summary = useMemo(
    () => computeWetLabCalibration(evaluations, target, measurements),
    [evaluations, target, measurements]
  );

  const analytics = useMemo(
    () => computeCalibrationAnalytics(summary, measurements),
    [summary, measurements]
  );

  const visibleUpdates = useMemo(() => {
    if (showAllRows || summary.updates.length <= 20) return summary.updates;
    const top20 = summary.updates.slice(0, 20);
    const active = summary.updates.find((u) => u.moleculeId === selectedMoleculeId);
    if (active && !top20.some((u) => u.moleculeId === active.moleculeId)) {
      return [...top20, active];
    }
    return top20;
  }, [summary.updates, showAllRows, selectedMoleculeId]);

  if (evaluations.length === 0) return null;

  const handleApply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveMolId) return;
    const ki = kiInput.trim() ? Number(kiInput) : null;
    const logS = logSInput.trim() ? Number(logSInput) : null;
    const tox = toxInput.trim() ? Number(toxInput) : null;
    if (
      (ki === null || !Number.isFinite(ki) || ki <= 0) &&
      (logS === null || !Number.isFinite(logS)) &&
      (tox === null || !Number.isFinite(tox))
    ) {
      return;
    }

    const nextEntry: WetLabMeasurement = {
      moleculeId: effectiveMolId,
      measuredKiNm: ki !== null && Number.isFinite(ki) && ki > 0 ? ki : null,
      measuredLogS: logS !== null && Number.isFinite(logS) ? logS : null,
      measuredToxPct: tox !== null && Number.isFinite(tox) ? tox : null,
      dmtaRound: roundInput,
    };

    onUpdateMeasurements([
      ...measurements.filter((m) => m.moleculeId !== effectiveMolId),
      nextEntry,
    ]);
    setKiInput('');
    setLogSInput('');
    setToxInput('');
  };

  const handleLoadSample = () => {
    const first = evaluations[0];
    if (!first) return;
    onUpdateMeasurements([
      {
        moleculeId: first.moleculeId,
        measuredKiNm: 22,
        measuredLogS: Number((first.esol.logS + 0.35).toFixed(2)),
        measuredToxPct: 18,
        dmtaRound: 1,
      },
    ]);
  };

  const handleLoadMultiRoundSampleCsv = () => {
    const sample = buildSampleWetLabCsv(evaluations, target);
    setCsvText(sample);
    const parsed = parseWetLabAssayCsv(sample, evaluations);
    onUpdateMeasurements(parsed.measurements);
    setCsvStatus(
      locale === 'en'
        ? `Loaded ${parsed.matchedCount} multi-round assay points (Rounds 1–3).`
        : `已载入 ${parsed.matchedCount} 条多轮湿实验实测数据（DMTA Round 1–3）并完成全批次贝叶斯校准。`
    );
  };

  const handleImportCsvText = (raw: string) => {
    const parsed = parseWetLabAssayCsv(raw, evaluations);
    if (parsed.matchedCount === 0) {
      setCsvStatus(
        locale === 'en'
          ? 'No rows matched current candidate IDs, names, or SMILES.'
          : '未匹配到当前批次候选分子的 ID、名称或 SMILES，请检查首列格式。'
      );
      return;
    }
    const mergedMap = new Map<string, WetLabMeasurement>();
    measurements.forEach((m) => mergedMap.set(m.moleculeId, m));
    parsed.measurements.forEach((m) => mergedMap.set(m.moleculeId, m));
    onUpdateMeasurements(Array.from(mergedMap.values()));
    setCsvStatus(
      locale === 'en'
        ? `Imported ${parsed.matchedCount} assay rows${parsed.unmatchedRows.length > 0 ? ` (${parsed.unmatchedRows.length} unmatched)` : ''}.`
        : `成功导入 ${parsed.matchedCount} 条实验测定记录${parsed.unmatchedRows.length > 0 ? `（${parsed.unmatchedRows.length} 条未匹配）` : ''}。`
    );
  };

  const handleUploadCsvFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const text = await file.text();
    setCsvText(text);
    setShowCsvDrawer(true);
    handleImportCsvText(text);
  };

  const handleFetchChembl = async () => {
    setChemblLoading(true);
    try {
      const resp = await fetch(
        `/api/external/chembl?q=${encodeURIComponent(target.symbol)}&uniprotId=${encodeURIComponent(target.uniprotId)}`
      );
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data = (await resp.json()) as {
        records?: LiveChemblRecord[];
        sourceMode?: 'live' | 'fallback_cache';
      };
      const recs = Array.isArray(data.records) ? data.records : [];
      setChemblRecords(recs);
      setChemblSourceMode(data.sourceMode ?? 'live');
      setCsvStatus(
        locale === 'en'
          ? `Retrieved ${recs.length} ChEMBL ${target.symbol} experimental IC50/Ki records (${data.sourceMode === 'fallback_cache' ? 'curated cache' : 'live EBI'}).`
          : `已从 ChEMBL 获取 ${recs.length} 条 ${target.symbol} 真实 IC50/Ki/EC50 实验测定记录（${data.sourceMode === 'fallback_cache' ? '标准基准缓存' : 'EBI 实时接口'}）。`
      );
    } catch {
      setCsvStatus(
        locale === 'en'
          ? 'Failed to fetch ChEMBL experimental bioactivities.'
          : '拉取 ChEMBL 实验活性数据失败，请稍后重试。'
      );
    } finally {
      setChemblLoading(false);
    }
  };

  const handleApplyChembl = () => {
    const mapped = mapChemblRecordsToWetLab(chemblRecords, evaluations, roundInput);
    if (mapped.measurements.length === 0) {
      setCsvStatus(
        locale === 'en'
          ? 'No ChEMBL records could be mapped to active candidates.'
          : '暂无可映射到当前候选池的 ChEMBL 记录。'
      );
      return;
    }
    const mergedMap = new Map<string, WetLabMeasurement>();
    measurements.forEach((m) => mergedMap.set(m.moleculeId, m));
    mapped.measurements.forEach((m) => mergedMap.set(m.moleculeId, m));
    onUpdateMeasurements(Array.from(mergedMap.values()));
    setCsvStatus(
      locale === 'en'
        ? `Backfilled ${mapped.measurements.length} ChEMBL experimental IC50/Ki points into Bayesian parity plot.`
        : `已一键回填 ${mapped.measurements.length} 条 ChEMBL 真实实验 IC50/Ki 数据到贝叶斯校准散点图与后验排序。`
    );
  };

  const nextWaveCand = summary.updates.find(
    (u) => u.moleculeId === summary.nextWaveRecommendationId
  );

  // Scatter SVG geometry (Predicted ΔG vs Measured ΔG, kcal/mol: -12.5 .. -5.5)
  const scatterW = 360;
  const scatterH = 210;
  const sPadL = 42;
  const sPadR = 16;
  const sPadT = 16;
  const sPadB = 30;
  const sInnerW = scatterW - sPadL - sPadR;
  const sInnerH = scatterH - sPadT - sPadB;
  const dgMin = -12.5;
  const dgMax = -5.5;
  const mapX = (dg: number) => sPadL + ((Math.max(dgMin, Math.min(dgMax, dg)) - dgMin) / (dgMax - dgMin)) * sInnerW;
  const mapY = (dg: number) => sPadT + sInnerH - ((Math.max(dgMin, Math.min(dgMax, dg)) - dgMin) / (dgMax - dgMin)) * sInnerH;

  return (
    <section
      aria-label={wl.title}
      data-testid="wetlab-calibration-card"
      className="bg-white border border-slate-200 rounded-lg p-5 space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
        <div className="space-y-1 max-w-2xl">
          <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
            <Beaker className="w-4 h-4 text-blue-600 shrink-0" />
            <span>{wl.title}</span>
          </h2>
          <p className="text-xs text-slate-500 leading-relaxed">{wl.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="wetlab-fetch-chembl-btn"
            disabled={chemblLoading}
            onClick={() => void handleFetchChembl()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-xs font-medium text-indigo-800 cursor-pointer disabled:opacity-50"
          >
            {chemblLoading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Database className="w-3.5 h-3.5" />
            )}
            <span>
              {locale === 'en' ? 'Fetch ChEMBL IC50/Ki' : '从 ChEMBL 拉取真实 IC50/Ki'}
            </span>
          </button>
          <button
            type="button"
            data-testid="wetlab-load-csv-sample-btn"
            onClick={handleLoadMultiRoundSampleCsv}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-xs font-medium text-emerald-800 cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>{locale === 'en' ? 'Load Multi-Round Assay CSV' : '载入多轮实测 CSV'}</span>
          </button>
          <button
            type="button"
            data-testid="wetlab-toggle-csv-btn"
            onClick={() => setShowCsvDrawer((v) => !v)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{locale === 'en' ? 'Batch CSV' : '批量导入 CSV'}</span>
          </button>
          <button
            type="button"
            data-testid="wetlab-load-demo-btn"
            onClick={handleLoadSample}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-blue-200 bg-blue-50 hover:bg-blue-100 text-xs font-medium text-blue-800 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {wl.loadDemoBtn}
          </button>
          {measurements.length > 0 && (
            <button
              type="button"
              onClick={() => {
                onUpdateMeasurements([]);
                setCsvStatus(null);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs text-slate-600 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {wl.clearBtn}
            </button>
          )}
        </div>
      </div>

      {/* Live ChEMBL Bioactivity Preview & 1-Click Calibration Backfill */}
      {chemblRecords.length > 0 && (
        <div
          data-testid="wetlab-chembl-preview"
          className="bg-indigo-50/50 border border-indigo-200 rounded-md p-3.5 space-y-2.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-indigo-950">
              <Database className="w-3.5 h-3.5 text-indigo-700" />
              <span>
                {locale === 'en'
                  ? `ChEMBL Experimental Bioactivities (${target.symbol})`
                  : `ChEMBL 公共数据库实测活性数据（${target.symbol}）`}
              </span>
              {chemblSourceMode && (
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white border border-indigo-200 text-indigo-700">
                  {chemblSourceMode === 'live' ? 'LIVE EBI' : 'CURATED CACHE'}
                </span>
              )}
            </div>
            <button
              type="button"
              data-testid="wetlab-apply-chembl-btn"
              onClick={handleApplyChembl}
              className="px-3 py-1 rounded bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-medium cursor-pointer"
            >
              {locale === 'en' ? '1-Click Backfill Calibration' : '一键回填到校准散点图'}
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
            {chemblRecords.slice(0, 4).map((rec) => (
              <div
                key={rec.activityId}
                className="bg-white border border-indigo-100 rounded p-2 text-[11px] space-y-0.5"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-semibold text-slate-900 truncate">{rec.moleculeName}</span>
                  <a
                    href={rec.chemblUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-mono text-[10px] text-indigo-700 hover:underline inline-flex items-center gap-0.5 shrink-0"
                  >
                    <span>{rec.chemblId}</span>
                    <ExternalLink className="w-2.5 h-2.5" />
                  </a>
                </div>
                <div className="font-mono tabular-nums text-slate-700">
                  {rec.standardType} {rec.relation} {rec.standardValueNm} nM
                  {rec.pchemblValue !== null ? ` · pChEMBL ${rec.pchemblValue}` : ''}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Batch CSV Paste & Upload Drawer */}
      {showCsvDrawer && (
        <div className="bg-slate-50 border border-slate-200 rounded-md p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-semibold text-slate-800">
              {locale === 'en'
                ? 'Batch Wet-Lab CSV Import (molecule_id/SMILES, ki_nM, logS, tox_pct, fold_4mM, dmta_round)'
                : '批量实验测定 CSV 导入（列：分子ID或SMILES, Ki_nM, LogS, Tox%, 4mM激活倍数, DMTA轮次）'}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 bg-white hover:bg-slate-100 text-[11px] font-medium text-slate-700 cursor-pointer"
              >
                <Upload className="w-3 h-3" />
                <span>{locale === 'en' ? 'Upload .csv' : '上传 CSV 文件'}</span>
              </button>
              <input
                ref={fileRef}
                type="file"
                accept=".csv,.tsv,.txt"
                onChange={handleUploadCsvFile}
                className="hidden"
              />
            </div>
          </div>
          <textarea
            rows={4}
            data-testid="wetlab-csv-textarea"
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            placeholder="molecule_id,ki_nM,logS,tox_pct,fold_4mM,dmta_round&#10;GCK-01,24,-4.1,16,1.65,1"
            className="w-full p-2.5 text-xs font-mono bg-white border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-slate-500">
              {locale === 'en'
                ? 'Auto-matches by molecule ID, candidate name, or canonical SMILES.'
                : '自动按候选分子 ID、名称或规范 SMILES 匹配并更新贝叶斯后验。'}
            </span>
            <button
              type="button"
              data-testid="wetlab-import-csv-submit"
              onClick={() => handleImportCsvText(csvText)}
              className="px-3 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium cursor-pointer"
            >
              {locale === 'en' ? 'Parse & Calibrate Batch' : '解析并校准批次'}
            </button>
          </div>
        </div>
      )}

      {csvStatus && (
        <div
          role="status"
          data-testid="wetlab-csv-status"
          className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md px-3 py-2"
        >
          {csvStatus}
        </div>
      )}

      {/* Single-Point Wet-Lab Input Bar */}
      <form
        onSubmit={handleApply}
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 bg-slate-50 border border-slate-200 rounded-md p-3"
      >
        <div className="lg:col-span-3">
          <select
            aria-label={wl.selectCandidate}
            value={effectiveMolId}
            onChange={(e) => setTargetMolId(e.target.value)}
            className="w-full text-xs border border-slate-200 rounded px-2.5 py-2 bg-white text-slate-800"
          >
            {evaluations.slice(0, 60).map((ev) => (
              <option key={ev.moleculeId} value={ev.moleculeId}>
                #{ev.rank} {localizeCandidateName(ev.moleculeId, ev.name, locale)}
              </option>
            ))}
          </select>
        </div>
        <div className="lg:col-span-2">
          <input
            type="number"
            step="any"
            min="0.1"
            aria-label={wl.kiPlaceholder}
            placeholder={wl.kiPlaceholder}
            value={kiInput}
            onChange={(e) => setKiInput(e.target.value)}
            className="w-full text-xs font-mono border border-slate-200 rounded px-2.5 py-2 bg-white text-slate-800"
          />
        </div>
        <div className="lg:col-span-2">
          <input
            type="number"
            step="0.01"
            aria-label={wl.logSPlaceholder}
            placeholder={wl.logSPlaceholder}
            value={logSInput}
            onChange={(e) => setLogSInput(e.target.value)}
            className="w-full text-xs font-mono border border-slate-200 rounded px-2.5 py-2 bg-white text-slate-800"
          />
        </div>
        <div className="lg:col-span-2 flex gap-1.5">
          <input
            type="number"
            step="1"
            min="0"
            max="100"
            aria-label={wl.toxPlaceholder}
            placeholder={wl.toxPlaceholder}
            value={toxInput}
            onChange={(e) => setToxInput(e.target.value)}
            className="w-full text-xs font-mono border border-slate-200 rounded px-2 py-2 bg-white text-slate-800"
          />
          <select
            aria-label="DMTA Round"
            value={roundInput}
            onChange={(e) => setRoundInput(Number(e.target.value))}
            className="w-16 shrink-0 text-xs font-mono border border-slate-200 rounded px-1.5 py-2 bg-white text-slate-700"
          >
            <option value={1}>R1</option>
            <option value={2}>R2</option>
            <option value={3}>R3</option>
          </select>
        </div>
        <div className="lg:col-span-3">
          <button
            type="submit"
            data-testid="wetlab-apply-btn"
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded bg-blue-600 hover:bg-blue-700 text-xs font-medium text-white cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            {wl.addMeasurementBtn}
          </button>
        </div>
      </form>

      {/* Calibration KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
        <div className="bg-slate-50 border border-slate-200 rounded-md p-3">
          <div className="text-[11px] text-slate-500">{wl.measuredCount}</div>
          <div
            data-testid="wetlab-measured-count"
            className="text-base font-mono font-bold tabular-nums text-slate-900 mt-0.5"
          >
            {summary.measuredCount} / {evaluations.length}
          </div>
        </div>
        <div className="bg-slate-50 border border-slate-200 rounded-md p-3">
          <div className="text-[11px] text-slate-500">{wl.rmseKcal}</div>
          <div className="text-base font-mono font-bold tabular-nums text-blue-700 mt-0.5">
            {summary.affinityRmseKcal !== null ? `${summary.affinityRmseKcal.toFixed(2)} kcal` : '—'}
          </div>
        </div>
        <div className="bg-slate-50 border border-slate-200 rounded-md p-3">
          <div className="text-[11px] text-slate-500">
            {locale === 'en' ? 'Calibration R² / ρ' : '校准相关性 R² / ρ'}
          </div>
          <div
            data-testid="wetlab-r2-rho"
            className="text-base font-mono font-bold tabular-nums text-emerald-700 mt-0.5"
          >
            {analytics.rSquared !== null
              ? `R²=${analytics.rSquared.toFixed(2)} · ρ=${analytics.spearmanRho !== null ? (analytics.spearmanRho >= 0 ? '+' : '') + analytics.spearmanRho.toFixed(2) : '—'}`
              : '—'}
          </div>
        </div>
        <div className="bg-slate-50 border border-slate-200 rounded-md p-3">
          <div className="text-[11px] text-slate-500">{wl.uncertaintyDrop}</div>
          <div className="text-base font-mono font-bold tabular-nums text-emerald-700 mt-0.5">
            {summary.avgUncertaintyReductionPct > 0 ? `−${summary.avgUncertaintyReductionPct}%` : '0%'}
          </div>
        </div>
        <div className="bg-slate-50 border border-slate-200 rounded-md p-3 col-span-2 lg:col-span-1">
          <div className="text-[11px] text-slate-500">{wl.nextWaveLabel}</div>
          <div className="text-xs font-semibold text-slate-900 mt-1 truncate">
            {nextWaveCand
              ? localizeCandidateName(nextWaveCand.moleculeId, nextWaveCand.moleculeName, locale)
              : '—'}
          </div>
        </div>
      </div>

      {/* Predicted vs Actual ΔG Scatter Plot & Multi-Round DMTA Hit-Rate Trajectory */}
      {analytics.scatterPoints.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left: Calibration Scatter Plot */}
          <div
            data-testid="wetlab-calibration-scatter"
            className="lg:col-span-7 bg-slate-50 border border-slate-200 rounded-md p-3.5 space-y-2"
          >
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-800">
                {locale === 'en'
                  ? 'Predicted vs Measured ΔG (kcal/mol) Parity Plot'
                  : '预测 vs 实测结合自由能 ΔG (kcal/mol) 校准散点图'}
              </span>
              <span className="font-mono text-[11px] text-slate-500">
                {analytics.maeKcal !== null ? `MAE ${analytics.maeKcal.toFixed(2)} kcal` : ''}
              </span>
            </div>
            <svg
              viewBox={`0 0 ${scatterW} ${scatterH}`}
              className="w-full h-auto bg-white border border-slate-200 rounded"
              role="img"
              aria-label="Predicted vs Measured Affinity Scatter Plot"
            >
              {/* ±1 kcal/mol tolerance corridor */}
              <polygon
                points={`${mapX(dgMin)},${mapY(dgMin + 1)} ${mapX(dgMax - 1)},${mapY(dgMax)} ${mapX(dgMax)},${mapY(dgMax)} ${mapX(dgMax)},${mapY(dgMax - 1)} ${mapX(dgMin + 1)},${mapY(dgMin)} ${mapX(dgMin)},${mapY(dgMin)}`}
                fill="#dbeafe"
                fillOpacity={0.45}
              />
              {/* Ideal parity y=x line */}
              <line
                x1={mapX(dgMin)}
                y1={mapY(dgMin)}
                x2={mapX(dgMax)}
                y2={mapY(dgMax)}
                stroke="#2563eb"
                strokeWidth={1.3}
                strokeDasharray="4 3"
              />
              {/* Grid ticks */}
              {[-12, -10, -8, -6].map((tick) => (
                <g key={tick}>
                  <line
                    x1={mapX(tick)}
                    y1={sPadT}
                    x2={mapX(tick)}
                    y2={sPadT + sInnerH}
                    stroke="#f1f5f9"
                    strokeWidth={1}
                  />
                  <line
                    x1={sPadL}
                    y1={mapY(tick)}
                    x2={scatterW - sPadR}
                    y2={mapY(tick)}
                    stroke="#f1f5f9"
                    strokeWidth={1}
                  />
                  <text
                    x={mapX(tick)}
                    y={scatterH - 10}
                    textAnchor="middle"
                    fontSize="8.5"
                    fill="#64748b"
                    fontFamily="monospace"
                  >
                    {tick}
                  </text>
                  <text
                    x={sPadL - 6}
                    y={mapY(tick) + 3}
                    textAnchor="end"
                    fontSize="8.5"
                    fill="#64748b"
                    fontFamily="monospace"
                  >
                    {tick}
                  </text>
                </g>
              ))}
              {/* Measured scatter points */}
              {analytics.scatterPoints.map((pt, idx) => {
                const cx = mapX(pt.predictedKcal);
                const cy = mapY(pt.measuredKcal);
                const color = pt.round === 1 ? '#2563eb' : pt.round === 2 ? '#059669' : '#7c3aed';
                const labelOffsets: Array<[number, number, 'start' | 'end']> = [
                  [7, -5, 'start'],
                  [-7, -5, 'end'],
                  [7, 10, 'start'],
                  [-7, 10, 'end'],
                ];
                const [dx, dy, anchor] = labelOffsets[idx % labelOffsets.length];
                return (
                  <g key={pt.moleculeId}>
                    <circle
                      cx={cx}
                      cy={cy}
                      r={4.5}
                      fill={color}
                      stroke="#ffffff"
                      strokeWidth={1.3}
                      className="cursor-pointer"
                      onClick={() => onSelectMolecule(pt.moleculeId)}
                    >
                      <title>
                        {`${pt.name} (R${pt.round}): Pred ${pt.predictedKcal.toFixed(2)} vs Meas ${pt.measuredKcal.toFixed(2)} kcal/mol`}
                      </title>
                    </circle>
                    <text
                      x={cx + dx}
                      y={cy + dy}
                      textAnchor={anchor}
                      fontSize="7.5"
                      fontWeight="600"
                      fill="#334155"
                      fontFamily="monospace"
                    >
                      R{pt.round}
                    </text>
                  </g>
                );
              })}
              <text
                x={10}
                y={sPadT + sInnerH / 2}
                textAnchor="middle"
                fontSize="8"
                fill="#475569"
                transform={`rotate(-90 10 ${sPadT + sInnerH / 2})`}
              >
                {locale === 'en' ? 'Measured ΔG (kcal/mol)' : '实测 ΔG (kcal/mol)'}
              </text>
              <text
                x={scatterW / 2}
                y={scatterH - 1}
                textAnchor="middle"
                fontSize="8"
                fill="#475569"
              >
                {locale === 'en' ? 'Predicted ΔG (kcal/mol)' : '预测 ΔG (kcal/mol)'}
              </text>
            </svg>
          </div>

          {/* Right: Multi-Round DMTA Trajectory */}
          <div
            data-testid="wetlab-dmta-trajectory"
            className="lg:col-span-5 bg-slate-50 border border-slate-200 rounded-md p-3.5 flex flex-col justify-between gap-3"
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-800 inline-flex items-center gap-1.5">
                  <TrendingUp className="w-3.5 h-3.5 text-emerald-700" />
                  <span>{locale === 'en' ? 'DMTA Multi-Round Hit Rate' : 'DMTA 多轮实验命中率轨迹'}</span>
                </span>
                <span className="text-[11px] font-mono text-slate-500">
                  {analytics.dmtaRounds.length} {locale === 'en' ? 'rounds' : '轮次'}
                </span>
              </div>

              <div className="space-y-2">
                {analytics.dmtaRounds.map((r) => (
                  <div
                    key={r.round}
                    className="bg-white border border-slate-200 rounded p-2.5 space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-900 font-mono">
                        Round {r.round} ({r.testedCount} {locale === 'en' ? 'assayed' : '个测定'})
                      </span>
                      <span className="font-mono font-bold tabular-nums text-emerald-700">
                        Hit {r.hitRatePct}% ({r.hitCount}/{r.testedCount})
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-600 transition-all"
                        style={{ width: `${Math.max(8, r.hitRatePct)}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] font-mono text-slate-500">
                      <span>Best Post: {r.bestPosteriorScore.toFixed(1)}</span>
                      <span>Mean Ki: {r.meanKiNm !== null ? `${r.meanKiNm} nM` : '—'}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <p className="text-[11px] text-slate-500 leading-relaxed">
              {locale === 'en'
                ? 'Shaded blue band marks ±1.0 kcal/mol chemical accuracy. Each DMTA round narrows 90% conformal uncertainty via Morgan-Tanimoto residual transfer.'
                : '蓝色带为 ±1.0 kcal/mol 化学精度区间；每轮湿实验反馈通过 Morgan Tanimoto 相似核收缩全库 90% 共形不确定性。'}
            </p>
          </div>
        </div>
      )}

      {/* Posterior Calibration Table (Paginated for 300+ scale) */}
      <div className="space-y-2">
        {summary.updates.length > 20 && (
          <div className="flex items-center justify-between text-[11px] text-slate-500">
            <span className="font-mono tabular-nums">
              {visibleUpdates.length} / {summary.updates.length}
            </span>
            <button
              type="button"
              onClick={() => setShowAllRows((v) => !v)}
              className="text-blue-700 hover:underline font-medium cursor-pointer"
            >
              {showAllRows
                ? locale === 'en'
                  ? 'Top 20 only'
                  : '仅看前 20 条'
                : locale === 'en'
                  ? `Show all ${summary.updates.length}`
                  : `展开全部 ${summary.updates.length} 条`}
            </button>
          </div>
        )}
        <div className="overflow-x-auto max-h-[420px] overflow-y-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 bg-white z-10">
              <tr className="border-b border-slate-200 text-[11px] text-slate-500">
                <th className="py-2 pr-3">{wl.colCandidate}</th>
                <th className="py-2 px-3 text-right">{wl.colPriorPost}</th>
                <th className="py-2 px-3 text-right">{wl.colSpanShift}</th>
                <th className="py-2 px-3 text-right">{wl.colResidual}</th>
                <th className="py-2 pl-3 text-right">{wl.colStatus}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleUpdates.map((u) => {
                const isSelected = u.moleculeId === selectedMoleculeId;
                return (
                  <tr
                    key={u.moleculeId}
                    onClick={() => onSelectMolecule(u.moleculeId)}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? 'bg-blue-50/50' : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="py-2.5 pr-3">
                      <div className="font-medium text-slate-900 flex items-center gap-1.5">
                        <span className="font-mono text-slate-500">#{u.posteriorRank}</span>
                        <span>{localizeCandidateName(u.moleculeId, u.moleculeName, locale)}</span>
                        {u.rankDelta !== 0 && (
                          <span
                            className={`text-[10px] font-mono px-1 rounded ${
                              u.rankDelta > 0
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-rose-50 text-rose-700'
                            }`}
                          >
                            {u.rankDelta > 0 ? `↑${u.rankDelta}` : `↓${Math.abs(u.rankDelta)}`}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                      <span className="text-slate-400">{u.priorScore.toFixed(1)}</span>
                      <span className="mx-1 text-slate-400">→</span>
                      <span className="font-semibold text-slate-900">{u.posteriorScore.toFixed(1)}</span>
                      {u.scoreShift !== 0 && (
                        <span
                          className={`ml-1.5 text-[11px] ${
                            u.scoreShift > 0 ? 'text-emerald-700' : 'text-rose-700'
                          }`}
                        >
                          ({u.scoreShift > 0 ? '+' : ''}
                          {u.scoreShift.toFixed(1)})
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap text-slate-700">
                      {u.priorUncertaintySpan.toFixed(2)} →{' '}
                      <span className="text-emerald-700 font-semibold">
                        {u.posteriorUncertaintySpan.toFixed(2)}
                      </span>{' '}
                      {u.uncertaintyReductionPct > 0 && (
                        <span className="text-[11px] text-emerald-700">
                          (−{u.uncertaintyReductionPct}%)
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {u.measuredAffinityKcal !== null
                        ? `${u.measuredAffinityKcal.toFixed(2)} (${u.residualKcal! >= 0 ? '+' : ''}${u.residualKcal!.toFixed(2)})`
                        : u.maxSimilarityToMeasured > 0
                          ? `Sim ${u.maxSimilarityToMeasured.toFixed(2)}`
                          : '—'}
                    </td>
                    <td className="py-2.5 pl-3 text-right whitespace-nowrap">
                      <span
                        className={`inline-block text-[11px] font-medium px-2 py-0.5 rounded border ${
                          u.isMeasured
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : summary.measuredCount > 0
                              ? 'bg-blue-50 text-blue-800 border-blue-200'
                              : 'bg-slate-100 text-slate-600 border-slate-200'
                        }`}
                      >
                        {u.isMeasured
                          ? wl.measuredBadge
                          : summary.measuredCount > 0
                            ? wl.calibratedBadge
                            : wl.unmeasuredBadge}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
};
