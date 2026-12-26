import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Dna, Loader2, Search, X } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import {
  buildCustomProteinTarget,
  inferTargetFamily,
} from '../scientific/customTargetEngine';
import { assessTargetDruggabilityAdvice } from '../scientific/v129ReliabilityEngine';
import type { ProteinTarget } from '../scientific/types';

interface CustomTargetOnboardingModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreateTarget: (target: ProteinTarget) => void;
}

const QUICK_EXAMPLES = [
  { symbol: 'TYK2', uniprotId: 'P29597', pdbId: '6DBK', diseaseArea: '自身免疫 / 银屑病 (TYK2 JH2 变构抑制)' },
  { symbol: 'NLRP3', uniprotId: 'Q96P20', pdbId: '7ALV', diseaseArea: '炎症小体 / 神经炎症与痛风' },
  { symbol: 'TCF7L2', uniprotId: 'Q9NQB0', pdbId: '1JPW', diseaseArea: 'T2DM 强遗传核转录因子（需模态降级评估）' },
  { symbol: 'SLC30A8', uniprotId: 'Q8IWU4', pdbId: '6XPE', diseaseArea: 'T2DM 锌转运体 ZnT8（功能缺失保护靶点）' },
];

export const CustomTargetOnboardingModal: React.FC<CustomTargetOnboardingModalProps> = ({
  isOpen,
  onClose,
  onCreateTarget,
}) => {
  const { locale } = useI18n();
  const isEn = locale === 'en';

  const [symbol, setSymbol] = useState('TYK2');
  const [name, setName] = useState('Non-receptor tyrosine-protein kinase TYK2');
  const [uniprotId, setUniprotId] = useState('P29597');
  const [pdbId, setPdbId] = useState('6DBK');
  const [diseaseArea, setDiseaseArea] = useState('Autoimmune / Inflammatory Disease');
  const [pathway, setPathway] = useState('JAK-STAT Signaling Pathway');
  const [bindingPocketNote, setBindingPocketNote] = useState('');
  const [sequenceLength, setSequenceLength] = useState<number>(1187);
  const [sequencePreview, setSequencePreview] = useState<string>('');
  const [pLddtScore, setPLddtScore] = useState<number>(91.2);
  const [isFetching, setIsFetching] = useState(false);
  const [fetchStatus, setFetchStatus] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const familyInfo = useMemo(
    () => inferTargetFamily(symbol, name, `${diseaseArea} ${pathway}`),
    [symbol, name, diseaseArea, pathway]
  );

  const druggabilityAdvice = useMemo(
    () =>
      assessTargetDruggabilityAdvice({
        symbol,
        druggabilityScore: pLddtScore >= 85 ? 76 : 54,
        evidenceScore: 88,
        pocketType: /transcription|ppi|interface/i.test(`${name} ${diseaseArea}`)
          ? 'PPI Interface'
          : 'Orthosteric',
      }),
    [symbol, name, diseaseArea, pLddtScore]
  );

  if (!isOpen) return null;

  const handleLiveLookup = async () => {
    const q = (uniprotId.trim() || symbol.trim()).toUpperCase();
    if (!q) return;
    setIsFetching(true);
    setErrorMsg(null);
    setFetchStatus(null);
    try {
      const [uniRes, afRes] = await Promise.all([
        fetch(`/api/external/uniprot?q=${encodeURIComponent(symbol.trim() || q)}`),
        fetch(
          `/api/external/alphafold?uniprotId=${encodeURIComponent(uniprotId.trim() || 'P29597')}&symbol=${encodeURIComponent(symbol.trim() || q)}`
        ),
      ]);

      let foundSummary: string[] = [];
      if (uniRes.ok) {
        const uData = (await uniRes.json()) as {
          entries?: Array<{
            accession?: string;
            geneName?: string;
            proteinName?: string;
            sequenceLength?: number;
            sequencePreview?: string;
            pdbIds?: string[];
          }>;
        };
        const first = uData.entries?.[0];
        if (first) {
          if (first.geneName) setSymbol(first.geneName.toUpperCase());
          if (first.proteinName) setName(first.proteinName);
          if (first.accession) setUniprotId(first.accession);
          if (first.sequenceLength) setSequenceLength(first.sequenceLength);
          if (first.sequencePreview) setSequencePreview(first.sequencePreview);
          if (first.pdbIds?.[0]) setPdbId(first.pdbIds[0]);
          foundSummary.push(`UniProt ${first.accession ?? ''}`);
        }
      }

      if (afRes.ok) {
        const aData = (await afRes.json()) as {
          entry?: {
            uniprotAccession?: string;
            globalMetricValue?: number;
            sequenceLength?: number;
            sourceMode?: string;
          };
        };
        if (aData.entry) {
          if (typeof aData.entry.globalMetricValue === 'number') {
            setPLddtScore(aData.entry.globalMetricValue);
          }
          if (typeof aData.entry.sequenceLength === 'number') {
            setSequenceLength(aData.entry.sequenceLength);
          }
          foundSummary.push(`AlphaFold pLDDT ${aData.entry.globalMetricValue ?? ''}`);
        }
      }

      setFetchStatus(
        foundSummary.length > 0
          ? isEn
            ? `Enriched from live DB: ${foundSummary.join(' · ')}`
            : `已从实时数据库自动补全：${foundSummary.join(' · ')}`
          : isEn
            ? 'No exact remote hit; you can still create this custom target directly.'
            : '未命中精确远程条目，您仍可直接基于下方参数完成新靶点建项。'
      );
    } catch {
      setFetchStatus(
        isEn
          ? 'External lookup offline — custom parameters ready for local target onboarding.'
          : '外部库暂不可达，可直接基于当前参数完成新靶点建项。'
      );
    } finally {
      setIsFetching(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const created = buildCustomProteinTarget({
      symbol,
      name,
      uniprotId,
      pdbId,
      diseaseArea,
      pathway,
      bindingPocketNote,
      sequenceLength,
      sequencePreview,
      pLddtScore,
    });
    if (!created) {
      setErrorMsg(isEn ? 'Please enter a valid Gene Symbol (at least 2 characters).' : '请输入有效的基因靶点符号（至少 2 个字母或数字）。');
      return;
    }
    onCreateTarget(created);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isEn ? 'Custom Target Onboarding' : '自定义新靶点一键建项'}
      data-testid="custom-target-builder"
      className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
    >
      <div className="w-full max-w-2xl bg-white rounded-xl border border-slate-200 shadow-2xl overflow-hidden">
        <div className="bg-slate-900 text-white px-5 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <Dna className="w-4 h-4 text-teal-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="text-sm font-bold truncate">
                {isEn ? 'Onboard Any Custom Protein Target (UniProt / PDB / AlphaFold)' : '任意新靶点一键建项（支持 UniProt / RCSB PDB / AlphaFold 3D 骨架）'}
              </h2>
              <p className="text-[11px] text-slate-300 truncate">
                {isEn
                  ? 'Auto-maps target family MoA rules and streams real Cα 3D backbone in Docking View.'
                  : '自动识别靶点家族机制规则，并在 3D 对接视图中实时拉取真实蛋白 Cα 主链骨架。'}
              </p>
            </div>
          </div>
          <button
            type="button"
            data-testid="custom-target-close-btn"
            onClick={onClose}
            aria-label="Close"
            className="h-8 w-8 inline-flex items-center justify-center rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {/* Quick Presets */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-medium text-slate-500">
              {isEn ? 'Quick Fill:' : '热门新靶点速填：'}
            </span>
            {QUICK_EXAMPLES.map((ex) => (
              <button
                key={ex.symbol}
                type="button"
                data-testid={`custom-target-preset-${ex.symbol}`}
                onClick={() => {
                  setSymbol(ex.symbol);
                  setUniprotId(ex.uniprotId);
                  setPdbId(ex.pdbId);
                  setDiseaseArea(ex.diseaseArea);
                  setName(`${ex.symbol} Human Druggable Target`);
                  setFetchStatus(null);
                }}
                className="px-2 py-0.5 text-[11px] font-mono rounded border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:border-blue-300 text-slate-700 cursor-pointer"
              >
                {ex.symbol} ({ex.pdbId})
              </button>
            ))}
          </div>

          {druggabilityAdvice.needsDegradation && (
            <div
              data-testid="custom-target-degradation-advice"
              className="rounded-lg bg-amber-50 border border-amber-300 p-3 space-y-1 text-xs text-amber-950"
            >
              <div className="flex items-center gap-1.5 font-bold text-amber-900">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>
                  {isEn
                    ? `Druggability Degradation Advice (${druggabilityAdvice.symbol}): ${druggabilityAdvice.targetClassLabelEn}`
                    : `强遗传 / 弱成药性靶点降级建议（${druggabilityAdvice.symbol}）：${druggabilityAdvice.targetClassLabelZh}`}
                </span>
              </div>
              <p className="text-[11px] leading-relaxed text-amber-900">
                {isEn ? druggabilityAdvice.recommendedModalityEn : druggabilityAdvice.recommendedModalityZh}
              </p>
              <p className="text-[11px] text-amber-800/90">
                {isEn ? druggabilityAdvice.rationaleEn : druggabilityAdvice.rationaleZh}
              </p>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-700">
                {isEn ? 'Gene Symbol *' : '靶点基因符号 *'}
              </label>
              <input
                type="text"
                data-testid="custom-target-symbol-input"
                value={symbol}
                onChange={(e) => setSymbol(e.target.value)}
                placeholder="e.g. TYK2, NLRP3"
                className="w-full h-9 px-3 text-xs font-mono bg-white border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-700">UniProt ID</label>
              <input
                type="text"
                data-testid="custom-target-uniprot-input"
                value={uniprotId}
                onChange={(e) => setUniprotId(e.target.value)}
                placeholder="e.g. P29597"
                className="w-full h-9 px-3 text-xs font-mono bg-white border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-700">
                {isEn ? 'RCSB PDB ID (4-char)' : 'RCSB PDB 晶体编号 (4位)'}
              </label>
              <input
                type="text"
                data-testid="custom-target-pdb-input"
                value={pdbId}
                onChange={(e) => setPdbId(e.target.value)}
                placeholder="e.g. 6DBK"
                className="w-full h-9 px-3 text-xs font-mono bg-white border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
            <div className="text-[11px] text-slate-600">
              <span className="font-semibold text-slate-800">
                {isEn ? 'Auto-Detected Family: ' : '自动识别靶点家族：'}
              </span>
              <span className="font-semibold text-blue-700">
                {isEn ? familyInfo.labelEn : familyInfo.labelZh}
              </span>
              <span className="block text-slate-500 mt-0.5">
                {isEn ? familyInfo.moaGuidanceEn : familyInfo.moaGuidanceZh}
              </span>
            </div>
            <button
              type="button"
              data-testid="custom-target-fetch-btn"
              disabled={isFetching}
              onClick={handleLiveLookup}
              className="h-8 px-3 inline-flex items-center gap-1.5 text-xs font-medium text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md cursor-pointer shrink-0 whitespace-nowrap"
            >
              {isFetching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
              <span>{isEn ? 'Auto-Fill UniProt/AF' : '联网自动补全 UniProt'}</span>
            </button>
          </div>

          {fetchStatus && (
            <div className="text-xs text-teal-800 bg-teal-50 border border-teal-200 rounded-md px-3 py-2 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>{fetchStatus}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-700">
                {isEn ? 'Protein Full Name' : '蛋白靶点全称'}
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full h-9 px-3 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-slate-700">
                {isEn ? 'Indication / Disease Area' : '适应症 / 治疗领域'}
              </label>
              <input
                type="text"
                value={diseaseArea}
                onChange={(e) => setDiseaseArea(e.target.value)}
                className="w-full h-9 px-3 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-medium text-slate-700">
              {isEn ? 'Binding Pocket & MoA Notes (optional)' : '结合口袋与机制备注（可选）'}
            </label>
            <input
              type="text"
              value={bindingPocketNote}
              onChange={(e) => setBindingPocketNote(e.target.value)}
              placeholder={isEn ? familyInfo.moaGuidanceEn : familyInfo.moaGuidanceZh}
              className="w-full h-9 px-3 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
            />
          </div>

          {errorMsg && (
            <div role="alert" className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-md px-3 py-2">
              ✖ {errorMsg}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="h-9 px-3.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-md cursor-pointer"
            >
              {isEn ? 'Cancel' : '取消'}
            </button>
            <button
              type="submit"
              data-testid="custom-target-create-btn"
              className="h-9 px-4 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md cursor-pointer"
            >
              {isEn ? 'Create & Activate Target' : '一键建项并切换至该靶点'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
