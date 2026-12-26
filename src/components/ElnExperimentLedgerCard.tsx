import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  CheckSquare,
  Download,
  FlaskConical,
  Plus,
  RefreshCw,
  ShieldAlert,
  Square,
  Trash2,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import type { CandidateEvaluation, ProteinTarget } from '../scientific/types';
import type { WetLabMeasurement } from '../scientific/dmtaEngine';
import {
  buildElnLedgerCsv,
  convertElnBatchToWetLabMeasurement,
  createElnBatchFromEvaluation,
  evaluateElnAssayStatus,
  evaluateElnQcStatus,
  type ElnAssayKey,
  type ElnBatchRecord,
} from '../scientific/v130PortfolioElnEngine';
import { buildStandardizedExportFilename } from '../scientific/v129ReliabilityEngine';

interface ElnExperimentLedgerCardProps {
  target: ProteinTarget;
  evaluations: CandidateEvaluation[];
  batches: ElnBatchRecord[];
  onUpdateBatches: (next: ElnBatchRecord[]) => void;
  onSyncMeasurementToQsar?: (measurement: WetLabMeasurement) => void;
}

export const ElnExperimentLedgerCard: React.FC<ElnExperimentLedgerCardProps> = ({
  target,
  evaluations,
  batches,
  onUpdateBatches,
  onSyncMeasurementToQsar,
}) => {
  const { locale } = useI18n();
  const isEn = locale === 'en';
  const [selectedBatchId, setSelectedBatchId] = useState<string>(batches[0]?.batchId ?? '');
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const activeBatch = useMemo(() => {
    if (batches.length === 0) return null;
    return batches.find((b) => b.batchId === selectedBatchId) ?? batches[0];
  }, [batches, selectedBatchId]);

  const showToast = (msg: string) => {
    setStatusNotice(msg);
    window.setTimeout(() => setStatusNotice(null), 3500);
  };

  const handleCreateBatchFromLead = () => {
    const lead = evaluations[0];
    if (!lead) return;
    const newBatch = createElnBatchFromEvaluation(lead, target, batches);
    const next = [newBatch, ...batches];
    onUpdateBatches(next);
    setSelectedBatchId(newBatch.batchId);
    showToast(
      isEn
        ? `Created ELN batch ${newBatch.batchId} for ${lead.name}`
        : `已新建湿实验 ELN 批次 ${newBatch.batchId}（${lead.name}）`
    );
  };

  const updateActiveBatch = (updater: (b: ElnBatchRecord) => ElnBatchRecord) => {
    if (!activeBatch) return;
    const next = batches.map((b) => (b.batchId === activeBatch.batchId ? updater(b) : b));
    onUpdateBatches(next);
  };

  const handleToggleSynthesisStep = (stepId: string) => {
    updateActiveBatch((b) => ({
      ...b,
      synthesisSteps: b.synthesisSteps.map((s) =>
        s.id === stepId ? { ...s, done: !s.done } : s
      ),
    }));
  };

  const handleAssayValueChange = (key: ElnAssayKey, value: string) => {
    updateActiveBatch((b) => ({
      ...b,
      assays: b.assays.map((a) =>
        a.key === key
          ? { ...a, measuredValue: value, status: evaluateElnAssayStatus(key, value) }
          : a
      ),
    }));
  };

  const handleZPrimeChange = (raw: string) => {
    const trimmed = raw.trim();
    const num = trimmed === '' ? null : Number(trimmed);
    const valid = num !== null && Number.isFinite(num) ? num : null;
    updateActiveBatch((b) => ({
      ...b,
      zPrimeFactor: valid,
      qcStatus: evaluateElnQcStatus(valid),
    }));
  };

  const handleSyncToQsar = () => {
    if (!activeBatch) return;
    const measurement = convertElnBatchToWetLabMeasurement(activeBatch);
    if (!measurement) {
      showToast(
        isEn
          ? 'Enter at least one measured value (IC50, LogS, or hERG) before syncing.'
          : '请先录入至少一项实测值（IC50 / 动力学 LogS / hERG）再回流校准。'
      );
      return;
    }
    onSyncMeasurementToQsar?.(measurement);
    updateActiveBatch((b) => ({
      ...b,
      syncedToQsar: true,
      syncedAtIso: new Date().toISOString(),
    }));
    showToast(
      isEn
        ? `Synced ${activeBatch.batchId} wet-lab assay data into Bayesian QSAR calibration!`
        : `已将批次 ${activeBatch.batchId} 实测数据回流至贝叶斯 QSAR 重校准闭环！`
    );
  };

  const handleExportCsv = () => {
    if (batches.length === 0) return;
    const csv = buildElnLedgerCsv(batches);
    const filename = buildStandardizedExportFilename(target.symbol, 'ELN_WetLab_Ledger', 'csv');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast(isEn ? `Exported ${filename}` : `已导出 ELN 湿实验台账 ${filename}`);
  };

  const handleDeleteBatch = (batchId: string) => {
    const next = batches.filter((b) => b.batchId !== batchId);
    onUpdateBatches(next);
    if (selectedBatchId === batchId) {
      setSelectedBatchId(next[0]?.batchId ?? '');
    }
  };

  const doneStepCount = activeBatch
    ? activeBatch.synthesisSteps.filter((s) => s.done).length
    : 0;

  return (
    <section
      data-testid="eln-experiment-ledger-card"
      className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <FlaskConical className="w-4 h-4 text-emerald-700 shrink-0" />
            <h2 className="text-sm font-bold text-slate-900">
              {isEn
                ? 'Structured ELN Experiment Ledger & Wet-Lab Closure Loop'
                : '湿实验 ELN 电子实验记录本与干湿闭环台账'}
            </h2>
            <span className="px-2 py-0.5 text-[10px] font-mono font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 rounded">
              {batches.length} {isEn ? 'ELN Batches' : '个湿实验批次'}
            </span>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            {isEn
              ? 'Track 50 mg synthesis checklists, log Tier-1 IC50/LogS/HLM/hERG results with Z′-factor QC (>=0.50), and feed validated measurements directly back into QSAR recalibration.'
              : '将干实验先导一键立项为带批次号的 ELN 记录，勾选 50 mg 合成进度、录入 Tier-1 酶学/水溶/代谢/hERG 实测与 Z′-factor 质控（≥0.50），并一键回流 QSAR 模型重校准。'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            data-testid="eln-create-lead-batch-btn"
            onClick={handleCreateBatchFromLead}
            disabled={evaluations.length === 0}
            className="h-8 px-3 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 rounded-md inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{isEn ? 'New ELN Batch from Lead' : '以当前头号先导立项 ELN'}</span>
          </button>
          {batches.length > 0 && (
            <button
              type="button"
              data-testid="eln-export-csv-btn"
              onClick={handleExportCsv}
              className="h-8 px-3 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-md inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isEn ? 'Export ELN CSV' : '导出 ELN 台账 CSV'}</span>
            </button>
          )}
        </div>
      </div>

      {statusNotice && (
        <div
          data-testid="eln-status-toast"
          className="flex items-center gap-2 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md px-3 py-2"
        >
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>{statusNotice}</span>
        </div>
      )}

      {batches.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50/70 p-5 text-center space-y-2">
          <p className="text-xs text-slate-600">
            {isEn
              ? 'No wet-lab ELN batches created yet. Click "New ELN Batch from Lead" above or trigger "Create ELN Batch" from Discovery Autopilot post-GO recommendations.'
              : '尚未创建湿实验 ELN 批次记录。点击上方「以当前头号先导立项 ELN」，或在全自主管线 GO 结题卡中点击「一键立项至 ELN 台账」即可自动生成批次号与检核表。'}
          </p>
        </div>
      ) : (
        activeBatch && (
          <div className="space-y-4">
            {/* Batch Selector Tabs */}
            <div className="flex flex-wrap items-center gap-1.5 pb-1 border-b border-slate-200">
              {batches.map((b) => {
                const isSel = b.batchId === activeBatch.batchId;
                return (
                  <button
                    key={b.batchId}
                    type="button"
                    onClick={() => setSelectedBatchId(b.batchId)}
                    className={`px-2.5 py-1 text-xs font-mono rounded-md border inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                      isSel
                        ? 'bg-slate-900 text-white border-slate-900 font-semibold'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <span>{b.batchId}</span>
                    <span className="text-[10px] opacity-80 font-sans truncate max-w-[110px]">
                      {b.moleculeName}
                    </span>
                    {b.syncedToQsar && (
                      <span className="text-[9px] px-1 rounded bg-emerald-500/20 text-emerald-200">
                        QSAR✓
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Active Batch Detail Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              {/* Left: Synthesis Checklist & Controls QC */}
              <div className="lg:col-span-5 space-y-3">
                <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-slate-900">
                        {activeBatch.batchId} · {activeBatch.moleculeName}
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono">
                        Target: {activeBatch.targetSymbol} · Verdict: {activeBatch.verdict}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteBatch(activeBatch.batchId)}
                      title={isEn ? 'Delete batch' : '删除此批次'}
                      className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-600 leading-relaxed">
                    {activeBatch.synthesisSummaryZh}
                  </p>

                  <div className="space-y-1.5 pt-1">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-slate-700">
                      <span>{isEn ? '50 mg Synthesis Checklist' : '50 mg 首合成路线核验清单'}</span>
                      <span className="font-mono text-emerald-700">
                        {doneStepCount}/{activeBatch.synthesisSteps.length}
                      </span>
                    </div>
                    {activeBatch.synthesisSteps.map((step) => (
                      <button
                        key={step.id}
                        type="button"
                        data-testid={`eln-step-${step.id}`}
                        onClick={() => handleToggleSynthesisStep(step.id)}
                        className={`w-full text-left px-2.5 py-1.5 rounded border text-[11px] flex items-start gap-2 cursor-pointer transition-colors ${
                          step.done
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-900 line-through'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {step.done ? (
                          <CheckSquare className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                        ) : (
                          <Square className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                        )}
                        <span>{step.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Positive / Negative Control + Z'-Factor QC */}
                <div className="rounded-lg border border-slate-200 bg-white p-3.5 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-900">
                      {isEn ? 'Assay Controls & Z′-Factor QC' : '阴阳对照与检测体系 Z′-Factor 质控'}
                    </span>
                    <span
                      data-testid="eln-qc-status-badge"
                      className={`px-2 py-0.5 text-[10px] font-mono font-bold rounded border ${
                        activeBatch.qcStatus === 'QC_PASS'
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                          : activeBatch.qcStatus === 'QC_FAIL'
                            ? 'bg-rose-50 text-rose-800 border-rose-300'
                            : 'bg-slate-100 text-slate-600 border-slate-200'
                      }`}
                    >
                      {activeBatch.qcStatus}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-600 space-y-1">
                    <div>
                      <span className="font-semibold text-emerald-800">
                        {isEn ? 'Positive Control:' : '阳性对照：'}
                      </span>{' '}
                      {activeBatch.positiveControlName}
                    </div>
                    <div>
                      <span className="font-semibold text-rose-800">
                        {isEn ? 'Negative Control:' : '阴性对照：'}
                      </span>{' '}
                      {activeBatch.negativeControlName}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <label className="text-[11px] font-semibold text-slate-700 shrink-0">
                      Z′-Factor (Gate ≥ 0.50):
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="-1"
                      max="1"
                      placeholder="0.74"
                      data-testid="eln-zprime-input"
                      value={activeBatch.zPrimeFactor ?? ''}
                      onChange={(e) => handleZPrimeChange(e.target.value)}
                      className="w-24 h-7 px-2 text-xs font-mono bg-white border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                    {activeBatch.qcStatus === 'QC_FAIL' && (
                      <span className="text-[10px] text-rose-700 inline-flex items-center gap-1">
                        <ShieldAlert className="w-3 h-3" />
                        {isEn ? 'Re-run assay' : '需复测体系'}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Right: Tier-1 Measured Assay Table + Sync Back to QSAR */}
              <div className="lg:col-span-7 flex flex-col justify-between gap-3">
                <div className="overflow-x-auto border border-slate-200 rounded-lg">
                  <table className="w-full min-w-[480px] text-xs text-left">
                    <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                      <tr>
                        <th className="py-2 px-3 font-semibold">{isEn ? 'Tier-1 Assay' : 'Tier-1 核心验证实验'}</th>
                        <th className="py-2 px-2 font-semibold">{isEn ? 'GO Gate' : '放行阈值'}</th>
                        <th className="py-2 px-2 font-semibold">{isEn ? 'Measured' : '实测录入'}</th>
                        <th className="py-2 px-3 font-semibold">{isEn ? 'Status' : '判定'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {activeBatch.assays.map((assay) => (
                        <tr key={assay.id} className="hover:bg-slate-50/70">
                          <td className="py-2 px-3 font-medium text-slate-800">
                            {isEn ? assay.labelEn : assay.labelZh}
                          </td>
                          <td className="py-2 px-2 font-mono text-[11px] text-slate-600">
                            {assay.goGate}
                          </td>
                          <td className="py-2 px-2">
                            <div className="inline-flex items-center gap-1">
                              <input
                                type="number"
                                step="any"
                                placeholder="--"
                                data-testid={`eln-assay-input-${assay.key}`}
                                value={assay.measuredValue}
                                onChange={(e) => handleAssayValueChange(assay.key, e.target.value)}
                                className="w-20 h-7 px-2 text-xs font-mono bg-white border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                              />
                              <span className="text-[10px] font-mono text-slate-500">{assay.unit}</span>
                            </div>
                          </td>
                          <td className="py-2 px-3">
                            <span
                              data-testid={`eln-assay-status-${assay.key}`}
                              className={`px-2 py-0.5 text-[10px] font-mono font-bold rounded border ${
                                assay.status === 'PASS'
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                  : assay.status === 'FAIL'
                                    ? 'bg-rose-50 text-rose-800 border-rose-200'
                                    : 'bg-slate-100 text-slate-500 border-slate-200'
                              }`}
                            >
                              {assay.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Sync Back to Bayesian QSAR Calibration Bar */}
                <div className="rounded-lg border border-blue-200 bg-blue-50/50 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-0.5 text-xs">
                    <div className="font-bold text-blue-950">
                      {isEn
                        ? 'DMTA Wet-to-Dry Feedback Sync'
                        : '干湿闭环回流：一键写入贝叶斯 QSAR 校准器'}
                    </div>
                    <p className="text-[11px] text-blue-900/80">
                      {activeBatch.syncedToQsar
                        ? isEn
                          ? `Synced to QSAR calibration at ${activeBatch.syncedAtIso?.slice(0, 19).replace('T', ' ')}`
                          : `已于 ${activeBatch.syncedAtIso?.slice(0, 19).replace('T', ' ')} 完成干湿数据回流校准`
                        : isEn
                          ? 'Feeds measured IC50, Kinetic LogS, and hERG safety directly into the live DMTA posterior ranker.'
                          : '将实测 IC50、动力学水溶性 LogS 与 hERG 自动写入下方贝叶斯 DMTA 校准模型，实时更新先导后验排序。'}
                    </p>
                  </div>
                  <button
                    type="button"
                    data-testid="eln-sync-qsar-btn"
                    onClick={handleSyncToQsar}
                    className="h-8 px-3.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md inline-flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>
                      {activeBatch.syncedToQsar
                        ? isEn
                          ? 'Re-Sync to QSAR'
                          : '再次回流 QSAR 重校准'
                        : isEn
                          ? 'Sync to QSAR Calibration'
                          : '同步回流 QSAR 重校准'}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )
      )}
    </section>
  );
};
