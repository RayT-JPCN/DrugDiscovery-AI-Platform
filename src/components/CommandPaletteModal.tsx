import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Atom, Compass, FlaskConical, Search, X } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { ADVANCED_TRANSLATIONS } from '../i18n/advancedTranslations';
import { V110_COPY } from '../i18n/v110Translations';
import { V112_COPY } from '../i18n/v112Translations';
import { V113_COPY } from '../i18n/v113Translations';
import { PRODUCT_NAV_LABEL } from '../data/versionNotes';
import { localizeCandidateName } from '../i18n/localizedDatasets';
import type { CandidateEvaluation, NavigationTab, ProteinTarget } from '../scientific/types';

interface CommandPaletteModalProps {
  isOpen: boolean;
  onClose: () => void;
  targets: ProteinTarget[];
  selectedTargetId: string;
  evaluations: CandidateEvaluation[];
  onSelectTab: (tab: NavigationTab) => void;
  onSelectTarget: (targetId: string) => void;
  onInspectMolecule: (smiles: string, name: string) => void;
}

interface PaletteAction {
  id: string;
  section: 'view' | 'target' | 'candidate';
  label: string;
  meta: string;
  searchBlob: string;
  run: () => void;
}

export const CommandPaletteModal: React.FC<CommandPaletteModalProps> = ({
  isOpen,
  onClose,
  targets,
  selectedTargetId,
  evaluations,
  onSelectTab,
  onSelectTarget,
  onInspectMolecule,
}) => {
  const { locale, t } = useI18n();
  const adv = ADVANCED_TRANSLATIONS[locale];
  const v110 = V110_COPY[locale];
  const v113 = V113_COPY[locale];
  const copy = V112_COPY[locale].commandPalette;

  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [isOpen]);

  const allActions = useMemo<PaletteAction[]>(() => {
    const views: Array<{ id: NavigationTab; label: string; keywords: string }> = [
      { id: 'workspace', label: t.nav.workspace, keywords: 'workspace target batch workflow 研究工作台' },
      { id: 'discovery', label: v113.navLabel, keywords: 'discovery autopilot target denovo fto off-target safetyscreen drylab ai 发现 靶点 新药 干实验 逆合成' },
      { id: 'explorer', label: t.nav.explorer, keywords: 'explorer 2d smiles fragment sketcher pains 分子探索器' },
      { id: 'predictions', label: t.nav.predictions, keywords: 'predictions fih dose herg chembl pka logd esol tox21 性质预测' },
      { id: 'docking', label: adv.nav.docking, keywords: '3d docking fep watermap alphafold pdb sdf 对接' },
      { id: 'report', label: t.nav.report, keywords: 'ai report gemini red team chat 科研报告' },
      { id: 'history', label: adv.nav.history, keywords: 'history compare cloud firestore bundle 历史对比' },
      { id: 'platform', label: t.nav.platform, keywords: 'platform architecture gcp python 平台与路线' },
      { id: 'product', label: PRODUCT_NAV_LABEL[locale], keywords: 'product changelog version release 产品档案' },
      { id: 'auth', label: v110.nav.loginAndLogs, keywords: 'login auth audit ip access logs 登录 访问日志 审计' },
    ];

    const viewActions: PaletteAction[] = views.map((v) => ({
      id: `view:${v.id}`,
      section: 'view',
      label: v.label,
      meta: v.id,
      searchBlob: `${v.label} ${v.id} ${v.keywords}`.toLowerCase(),
      run: () => {
        onSelectTab(v.id);
        onClose();
      },
    }));

    const targetActions: PaletteAction[] = targets.map((tgt) => ({
      id: `target:${tgt.targetId}`,
      section: 'target',
      label: `${tgt.symbol} — ${tgt.name}`,
      meta: tgt.targetId === selectedTargetId ? 'ACTIVE' : tgt.uniprotId,
      searchBlob: `${tgt.symbol} ${tgt.name} ${tgt.uniprotId} ${tgt.diseaseArea}`.toLowerCase(),
      run: () => {
        onSelectTarget(tgt.targetId);
        onSelectTab('workspace');
        onClose();
      },
    }));

    const candActions: PaletteAction[] = evaluations.slice(0, 8).map((ev) => {
      const locName = localizeCandidateName(ev.moleculeId, ev.name, locale);
      return {
        id: `cand:${ev.moleculeId}`,
        section: 'candidate',
        label: `#${ev.rank} ${locName}`,
        meta: `${ev.descriptors.formula} · Score ${ev.compositeScore.toFixed(1)}`,
        searchBlob: `${locName} ${ev.name} ${ev.moleculeId} ${ev.smiles}`.toLowerCase(),
        run: () => {
          onInspectMolecule(ev.smiles, locName);
          onClose();
        },
      };
    });

    return [...viewActions, ...targetActions, ...candActions];
  }, [
    t.nav,
    adv.nav,
    v110.nav,
    v113.navLabel,
    locale,
    targets,
    selectedTargetId,
    evaluations,
    onSelectTab,
    onSelectTarget,
    onInspectMolecule,
    onClose,
  ]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allActions;
    return allActions.filter((a) => a.searchBlob.includes(q));
  }, [allActions, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  if (!isOpen) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (filtered.length > 0 ? (prev + 1) % filtered.length : 0));
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) =>
        filtered.length > 0 ? (prev - 1 + filtered.length) % filtered.length : 0
      );
      return;
    }
    if (e.key === 'Enter' && filtered[activeIndex]) {
      e.preventDefault();
      filtered[activeIndex].run();
    }
  };

  const sectionTitle = (s: PaletteAction['section']): string => {
    if (s === 'view') return copy.sectionViews;
    if (s === 'target') return copy.sectionTargets;
    return copy.sectionCandidates;
  };

  return (
    <div
      data-testid="command-palette-modal"
      role="dialog"
      aria-modal="true"
      aria-label={copy.triggerHint}
      className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] px-4 bg-slate-900/40 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="w-full max-w-xl bg-white border border-slate-200 rounded-xl shadow-2xl overflow-hidden"
        onKeyDown={handleKeyDown}
      >
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-slate-200">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            data-testid="command-palette-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={copy.placeholder}
            className="flex-1 text-sm text-slate-900 placeholder:text-slate-400 bg-transparent focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1 rounded hover:bg-slate-100 text-slate-500 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[380px] overflow-y-auto divide-y divide-slate-100">
          {filtered.length === 0 ? (
            <div className="px-4 py-8 text-center text-xs text-slate-500">{copy.emptyResult}</div>
          ) : (
            filtered.map((item, idx) => {
              const prevSection = idx > 0 ? filtered[idx - 1].section : null;
              const showHeader = prevSection !== item.section;
              const isSelected = idx === activeIndex;
              return (
                <React.Fragment key={item.id}>
                  {showHeader && (
                    <div className="px-4 py-1.5 bg-slate-50 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      {sectionTitle(item.section)}
                    </div>
                  )}
                  <button
                    type="button"
                    data-testid={`palette-item-${item.id}`}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={item.run}
                    className={`w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left text-xs transition-colors cursor-pointer ${
                      isSelected ? 'bg-blue-50 text-blue-900' : 'text-slate-800 hover:bg-slate-50'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      {item.section === 'view' ? (
                        <Compass className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                      ) : item.section === 'target' ? (
                        <FlaskConical className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                      ) : (
                        <Atom className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                      )}
                      <span className="font-medium truncate">{item.label}</span>
                    </span>
                    <span className="flex items-center gap-2 shrink-0">
                      <span className="text-[11px] font-mono text-slate-500">{item.meta}</span>
                      <ArrowRight className="w-3 h-3 text-slate-400" />
                    </span>
                  </button>
                </React.Fragment>
              );
            })
          )}
        </div>

        <div className="px-4 py-2 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-500">
          <span>{copy.escHint}</span>
          <span className="font-mono">Ctrl / ⌘ + K</span>
        </div>
      </div>
    </div>
  );
};
