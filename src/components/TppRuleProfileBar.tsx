import React, { useMemo, useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronUp, RotateCcw, Save, ShieldAlert, Sliders } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import type { CandidateEvaluation } from '../scientific/types';
import {
  BUILTIN_TPP_PROFILES,
  evaluateCandidatesUnderTppProfile,
  type TppRuleProfile,
} from '../scientific/v130PortfolioElnEngine';

interface TppRuleProfileBarProps {
  evaluations: CandidateEvaluation[];
  activeProfile: TppRuleProfile;
  customProfiles: TppRuleProfile[];
  onSelectProfile: (profileId: string) => void;
  onSaveCustomProfile: (profile: TppRuleProfile) => void;
  compact?: boolean;
}

export const TppRuleProfileBar: React.FC<TppRuleProfileBarProps> = ({
  evaluations,
  activeProfile,
  customProfiles,
  onSelectProfile,
  onSaveCustomProfile,
  compact = false,
}) => {
  const { locale } = useI18n();
  const isEn = locale === 'en';

  const allProfiles = useMemo(
    () => [...BUILTIN_TPP_PROFILES, ...customProfiles],
    [customProfiles]
  );

  const compliance = useMemo(
    () => evaluateCandidatesUnderTppProfile(evaluations, activeProfile),
    [evaluations, activeProfile]
  );

  const [editorOpen, setEditorOpen] = useState(false);
  const [draftName, setDraftName] = useState('');
  const [draftThresholds, setDraftThresholds] = useState(activeProfile.thresholds);
  const [draftWeights, setDraftWeights] = useState(activeProfile.weights);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const openEditorFromCurrent = () => {
    setDraftName(
      isEn ? `${activeProfile.nameEn.slice(0, 22)} Custom` : `${activeProfile.nameZh.slice(0, 12)}·自定义`
    );
    setDraftThresholds({ ...activeProfile.thresholds });
    setDraftWeights({ ...activeProfile.weights });
    setEditorOpen((prev) => !prev);
  };

  const handleSaveCustom = () => {
    const cleanName = draftName.trim() || (isEn ? 'Corporate Custom TPP' : '企业自定义成药标准');
    const slug = `CUSTOM_${Date.now().toString(36).toUpperCase()}`;
    const nextVersion = `CUSTOM-v${customProfiles.length + 1}.0`;
    const newProfile: TppRuleProfile = {
      id: slug,
      nameZh: cleanName,
      nameEn: cleanName,
      version: nextVersion,
      descriptionZh: `MW≤${draftThresholds.maxMw}, cLogP≤${draftThresholds.maxLogP}, LogS≥${draftThresholds.minLogS}, TPSA≤${draftThresholds.maxTpsa}, Tox≤${draftThresholds.maxToxPct}%, SA≤${draftThresholds.maxSaScore}`,
      descriptionEn: `MW<=${draftThresholds.maxMw}, cLogP<=${draftThresholds.maxLogP}, LogS>=${draftThresholds.minLogS}, TPSA<=${draftThresholds.maxTpsa}, Tox<=${draftThresholds.maxToxPct}%, SA<=${draftThresholds.maxSaScore}`,
      isBuiltin: false,
      thresholds: { ...draftThresholds },
      weights: { ...draftWeights },
    };
    onSaveCustomProfile(newProfile);
    setEditorOpen(false);
    setSavedNotice(isEn ? `Saved & applied ${cleanName}` : `已保存并应用标准「${cleanName}」`);
    window.setTimeout(() => setSavedNotice(null), 3500);
  };

  return (
    <section
      data-testid="tpp-rule-profile-bar"
      className="bg-white border border-slate-200 rounded-xl p-4 space-y-3"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <Sliders className="w-4 h-4 text-blue-700 shrink-0" />
            <h3 className="text-xs font-bold text-slate-900">
              {isEn
                ? 'Corporate TPP Rule Profile & MPO Standard'
                : '项目成药标准与自定义规则引擎（TPP + MPO 权重模板）'}
            </h3>
            <span
              data-testid="active-tpp-profile-badge"
              className="px-2 py-0.5 text-[10px] font-mono font-bold bg-blue-50 text-blue-800 border border-blue-200 rounded"
            >
              {isEn ? activeProfile.nameEn : activeProfile.nameZh} · {activeProfile.version}
            </span>
            <span
              className={`px-2 py-0.5 text-[10px] font-mono font-semibold rounded border ${
                compliance.passRatePct >= 75
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : compliance.passRatePct >= 40
                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                    : 'bg-rose-50 text-rose-800 border-rose-200'
              }`}
            >
              {isEn ? 'Pass' : '全规则通过'} {compliance.passCount}/{evaluations.length} ({compliance.passRatePct}%)
            </span>
          </div>
          <p className="text-[11px] text-slate-600">
            {isEn ? activeProfile.descriptionEn : activeProfile.descriptionZh}
            {compliance.topViolationLabel && (
              <span className="ml-2 text-rose-700 font-medium">
                · {isEn ? 'Top Rule Trigger:' : '主要触发项：'} {compliance.topViolationLabel}
              </span>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {savedNotice && (
            <span className="text-[11px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
              {savedNotice}
            </span>
          )}
          <button
            type="button"
            data-testid="tpp-customize-toggle-btn"
            onClick={openEditorFromCurrent}
            className="h-7 px-2.5 text-[11px] font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-300 rounded-md inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            {editorOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            <span>{isEn ? 'Customize Rules' : '自定义阈值/权重'}</span>
          </button>
        </div>
      </div>

      {/* Preset & Custom Profile Switcher Buttons */}
      <div className="flex flex-wrap items-center gap-1.5">
        {allProfiles.map((prof) => {
          const isActive = prof.id === activeProfile.id;
          return (
            <button
              key={prof.id}
              type="button"
              data-testid={`tpp-preset-btn-${prof.id}`}
              onClick={() => onSelectProfile(prof.id)}
              className={`px-2.5 py-1 text-[11px] rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                isActive
                  ? 'bg-slate-900 text-white border-slate-900 font-semibold'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {isEn ? prof.nameEn : prof.nameZh}
              {!prof.isBuiltin && (
                <span className="ml-1 text-[10px] opacity-80 font-mono">★</span>
              )}
            </button>
          );
        })}
      </div>

      {/* Inline Collapsible Rule Threshold & Weight Editor */}
      {editorOpen && (
        <div
          data-testid="tpp-rule-editor-panel"
          className="rounded-lg border border-blue-200 bg-blue-50/40 p-3.5 space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
            <label className="space-y-1 sm:col-span-2">
              <span className="text-[11px] font-semibold text-slate-700">
                {isEn ? 'Custom Profile Name' : '自定义模板名称'}
              </span>
              <input
                type="text"
                data-testid="tpp-custom-name-input"
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                className="w-full h-8 px-2.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] font-semibold text-slate-700">Max MW (Da)</span>
              <input
                type="number"
                data-testid="tpp-max-mw-input"
                value={draftThresholds.maxMw}
                onChange={(e) =>
                  setDraftThresholds((p) => ({ ...p, maxMw: Number(e.target.value) || 500 }))
                }
                className="w-full h-8 px-2 text-xs font-mono bg-white border border-slate-300 rounded-md"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] font-semibold text-slate-700">Max TPSA (Å²)</span>
              <input
                type="number"
                value={draftThresholds.maxTpsa}
                onChange={(e) =>
                  setDraftThresholds((p) => ({ ...p, maxTpsa: Number(e.target.value) || 140 }))
                }
                className="w-full h-8 px-2 text-xs font-mono bg-white border border-slate-300 rounded-md"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] font-semibold text-slate-700">Max cLogP</span>
              <input
                type="number"
                step="0.1"
                value={draftThresholds.maxLogP}
                onChange={(e) =>
                  setDraftThresholds((p) => ({ ...p, maxLogP: Number(e.target.value) || 5 }))
                }
                className="w-full h-8 px-2 text-xs font-mono bg-white border border-slate-300 rounded-md"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] font-semibold text-slate-700">Min LogS</span>
              <input
                type="number"
                step="0.1"
                value={draftThresholds.minLogS}
                onChange={(e) =>
                  setDraftThresholds((p) => ({ ...p, minLogS: Number(e.target.value) || -5 }))
                }
                className="w-full h-8 px-2 text-xs font-mono bg-white border border-slate-300 rounded-md"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] font-semibold text-slate-700">Max Tox21 (%)</span>
              <input
                type="number"
                value={draftThresholds.maxToxPct}
                onChange={(e) =>
                  setDraftThresholds((p) => ({ ...p, maxToxPct: Number(e.target.value) || 35 }))
                }
                className="w-full h-8 px-2 text-xs font-mono bg-white border border-slate-300 rounded-md"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] font-semibold text-slate-700">Max SA Score</span>
              <input
                type="number"
                step="0.1"
                value={draftThresholds.maxSaScore}
                onChange={(e) =>
                  setDraftThresholds((p) => ({ ...p, maxSaScore: Number(e.target.value) || 4.5 }))
                }
                className="w-full h-8 px-2 text-xs font-mono bg-white border border-slate-300 rounded-md"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-blue-200/70">
            <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600">
              <span>{isEn ? 'MPO Weights:' : 'MPO 权重：'}</span>
              {(['solubility', 'safety', 'qed', 'oral', 'moa'] as const).map((k) => (
                <label key={k} className="inline-flex items-center gap-1">
                  <span className="uppercase font-mono text-[10px]">{k}</span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={draftWeights[k]}
                    onChange={(e) =>
                      setDraftWeights((p) => ({ ...p, [k]: Math.max(0, Number(e.target.value) || 0) }))
                    }
                    className="w-12 h-6 px-1 text-[11px] font-mono bg-white border border-slate-300 rounded"
                  />
                </label>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setDraftThresholds({ ...BUILTIN_TPP_PROFILES[0].thresholds });
                  setDraftWeights({ ...BUILTIN_TPP_PROFILES[0].weights });
                }}
                className="h-7 px-2.5 text-[11px] text-slate-700 bg-white border border-slate-300 rounded-md inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>{isEn ? 'Reset' : '恢复默认'}</span>
              </button>
              <button
                type="button"
                data-testid="tpp-save-custom-btn"
                onClick={handleSaveCustom}
                className="h-7 px-3 text-[11px] font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md inline-flex items-center gap-1 cursor-pointer"
              >
                <Save className="w-3 h-3" />
                <span>{isEn ? 'Save & Apply Profile' : '保存并立即生效'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Compact Live Candidate Compliance Strip */}
      {!compact && compliance.orderedCandidates.length > 0 && (
        <div
          data-testid="tpp-compliance-strip"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2"
        >
          {compliance.orderedCandidates.slice(0, 4).map((item) => (
            <div
              key={item.moleculeId}
              className={`rounded-lg border px-3 py-2 text-xs ${
                item.passedAllRules
                  ? 'bg-emerald-50/50 border-emerald-200'
                  : 'bg-rose-50/40 border-rose-200'
              }`}
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="font-semibold text-slate-900 truncate">{item.moleculeName}</span>
                <span className="font-mono font-bold text-slate-800 shrink-0">
                  MPO {item.customMpoScore.toFixed(1)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-1 mt-1 text-[11px]">
                <span
                  className={`inline-flex items-center gap-1 font-medium ${
                    item.passedAllRules ? 'text-emerald-800' : 'text-rose-800'
                  }`}
                >
                  {item.passedAllRules ? (
                    <CheckCircle2 className="w-3 h-3 shrink-0" />
                  ) : (
                    <ShieldAlert className="w-3 h-3 shrink-0" />
                  )}
                  <span>
                    {item.rulePassCount}/{item.totalRuleCount} {isEn ? 'PASS' : '达标'}
                  </span>
                </span>
                <span className="font-mono text-[10px] text-slate-500">SA {item.saScore.toFixed(1)}</span>
              </div>
              {item.violations.length > 0 && (
                <div className="mt-1 text-[10px] font-mono text-rose-700 truncate" title={item.violations.join(' · ')}>
                  {item.violations.slice(0, 2).join(' · ')}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
