import React, { useState } from 'react';
import { ChevronDown, ChevronUp, ExternalLink, Globe, Plus, Search } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { V14_TRANSLATIONS } from '../i18n/v14Translations';
import type { ProteinTarget } from '../scientific/types';

interface PubChemItem {
  cid: number;
  name: string;
  smiles: string;
  formula: string;
  molecularWeight: number;
  iupacName: string;
  pubchemUrl: string;
}

interface LiveBiomedLookupProps {
  onAddCandidate: (name: string, smiles: string) => string | null;
  onInspectMolecule: (smiles: string, name: string) => void;
  onLoadLiveTarget: (target: ProteinTarget) => void;
}

export const LiveBiomedLookup: React.FC<LiveBiomedLookupProps> = ({
  onAddCandidate,
  onInspectMolecule,
  onLoadLiveTarget,
}) => {
  const { locale } = useI18n();
  const copy = V14_TRANSLATIONS[locale].liveLookup;

  const [isOpen, setIsOpen] = useState(false);
  const [mode, setMode] = useState<'pubchem' | 'uniprot'>('pubchem');
  const [query, setQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [pubchemResults, setPubchemResults] = useState<PubChemItem[]>([]);
  const [uniprotResults, setUniprotResults] = useState<ProteinTarget[]>([]);

  const pubchemExamples = ['Metformin', 'Sitagliptin', 'Empagliflozin', 'Erlotinib'];
  const uniprotExamples = ['DPP4', 'KCNJ11', 'SLC5A2', 'INSR'];

  const runSearch = async (overrideQuery?: string, overrideMode?: 'pubchem' | 'uniprot') => {
    const activeMode = overrideMode ?? mode;
    const q = (overrideQuery ?? query).trim();
    if (!q) return;

    setIsLoading(true);
    setError(null);
    setToast(null);
    try {
      const endpoint =
        activeMode === 'pubchem'
          ? `/api/external/pubchem?q=${encodeURIComponent(q)}`
          : `/api/external/uniprot?q=${encodeURIComponent(q)}`;
      const resp = await fetch(endpoint);
      const data = await resp.json();
      if (!resp.ok) {
        setError(data.error ?? `HTTP ${resp.status}`);
        if (activeMode === 'pubchem') setPubchemResults([]);
        else setUniprotResults([]);
        return;
      }

      if (activeMode === 'pubchem') {
        setPubchemResults(Array.isArray(data.results) ? data.results : []);
      } else {
        setUniprotResults(Array.isArray(data.targets) ? data.targets : []);
      }
    } catch {
      setError('Network error while querying live biomedical proxy.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    runSearch();
  };

  const handleAddPubchem = (item: PubChemItem) => {
    const err = onAddCandidate(`${item.name} (CID ${item.cid})`, item.smiles);
    if (err) {
      setError(err);
      return;
    }
    setError(null);
    setToast(`${copy.addedCandidateToast}: ${item.name} (CID ${item.cid})`);
  };

  const handleSelectTarget = (target: ProteinTarget) => {
    onLoadLiveTarget(target);
    setToast(`${copy.loadedTargetToast}: ${target.symbol} (${target.uniprotId})`);
  };

  return (
    <div className="border border-slate-200 rounded-md bg-slate-50/70">
      <button
        type="button"
        data-testid="live-biomed-toggle"
        onClick={() => setIsOpen((v) => !v)}
        className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs font-medium text-slate-800 hover:bg-slate-100/80 transition-colors cursor-pointer rounded-md"
      >
        <span className="inline-flex items-center gap-2">
          <Globe className="w-3.5 h-3.5 text-blue-700" />
          <span>{copy.toggleLabel}</span>
          <span className="font-mono text-[10px] text-blue-700 bg-blue-50 border border-blue-200 px-1.5 py-0.5 rounded">
            {copy.liveBadge}
          </span>
        </span>
        {isOpen ? (
          <ChevronUp className="w-3.5 h-3.5 text-slate-500" />
        ) : (
          <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
        )}
      </button>

      {isOpen && (
        <div
          data-testid="live-biomed-panel"
          className="px-3.5 pb-3.5 pt-2 border-t border-slate-200 space-y-3 bg-white rounded-b-md"
        >
          <p className="text-[11px] text-slate-500 leading-relaxed">{copy.panelSubtitle}</p>

          {/* Mode Tabs */}
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
            <button
              type="button"
              data-testid="live-tab-pubchem"
              onClick={() => {
                setMode('pubchem');
                setError(null);
              }}
              className={`flex-1 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer ${
                mode === 'pubchem'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {copy.tabPubchem}
            </button>
            <button
              type="button"
              data-testid="live-tab-uniprot"
              onClick={() => {
                setMode('uniprot');
                setError(null);
              }}
              className={`flex-1 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer ${
                mode === 'uniprot'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {copy.tabUniprot}
            </button>
          </div>

          <form onSubmit={handleSubmit} className="flex items-center gap-2">
            <input
              type="text"
              data-testid="live-biomed-input"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={mode === 'pubchem' ? copy.pubchemPlaceholder : copy.uniprotPlaceholder}
              className="flex-1 h-9 px-2.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:border-blue-600"
            />
            <button
              type="submit"
              data-testid="live-biomed-search-btn"
              disabled={isLoading || !query.trim()}
              className="h-9 px-3 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:bg-blue-400 rounded-md inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Search className="w-3.5 h-3.5" />
              <span>{isLoading ? copy.searchingBtn : copy.searchBtn}</span>
            </button>
          </form>

          {/* Quick Examples */}
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="text-slate-400">{copy.quickExamples}</span>
            {(mode === 'pubchem' ? pubchemExamples : uniprotExamples).map((ex) => (
              <button
                key={ex}
                type="button"
                onClick={() => {
                  setQuery(ex);
                  runSearch(ex, mode);
                }}
                className="font-mono px-2 py-0.5 text-slate-700 bg-slate-100 hover:bg-blue-50 hover:text-blue-700 rounded cursor-pointer transition-colors"
              >
                {ex}
              </button>
            ))}
          </div>

          {error && (
            <div role="alert" className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded px-3 py-2">
              ✖ {error}
            </div>
          )}

          {toast && (
            <div role="status" className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded px-3 py-2">
              ● {toast}
            </div>
          )}

          {/* PubChem Results */}
          {mode === 'pubchem' && (
            <div className="space-y-2">
              {pubchemResults.length === 0 ? (
                <p className="text-[11px] text-slate-400">{copy.emptyHintPubchem}</p>
              ) : (
                pubchemResults.map((item) => (
                  <div
                    key={item.cid}
                    data-testid="live-pubchem-result"
                    className="border border-slate-200 rounded-md p-2.5 space-y-1.5 bg-slate-50/60 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="font-semibold text-slate-900">
                        {item.name}{' '}
                        <span className="font-mono text-[11px] text-blue-700">
                          CID {item.cid}
                        </span>
                      </div>
                      <span className="font-mono text-[11px] text-slate-500">
                        {item.formula} · {item.molecularWeight.toFixed(1)} Da
                      </span>
                    </div>
                    <p className="font-mono text-[11px] text-slate-600 break-all">{item.smiles}</p>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => handleAddPubchem(item)}
                        className="px-2.5 py-1 text-[11px] font-medium text-white bg-blue-700 hover:bg-blue-800 rounded inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                        <span>{copy.addCandidateBtn}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onInspectMolecule(item.smiles, `${item.name} (CID ${item.cid})`)}
                        className="px-2.5 py-1 text-[11px] font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded cursor-pointer"
                      >
                        {copy.inspectBtn}
                      </button>
                      {item.pubchemUrl && (
                        <a
                          href={item.pubchemUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="ml-auto text-[11px] font-mono text-blue-700 hover:underline inline-flex items-center gap-1"
                        >
                          <span>PubChem</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* UniProt Results */}
          {mode === 'uniprot' && (
            <div className="space-y-2">
              {uniprotResults.length === 0 ? (
                <p className="text-[11px] text-slate-400">{copy.emptyHintUniprot}</p>
              ) : (
                uniprotResults.map((target) => (
                  <div
                    key={target.targetId}
                    data-testid="live-uniprot-result"
                    className="border border-slate-200 rounded-md p-2.5 space-y-1.5 bg-slate-50/60 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="font-semibold text-slate-900">
                        {target.symbol}{' '}
                        <span className="font-mono text-[11px] text-blue-700">
                          {target.uniprotId}
                        </span>
                      </div>
                      <span className="font-mono text-[11px] text-slate-500">
                        {target.sequenceLength} aa · {target.pdbId}
                      </span>
                    </div>
                    <div className="text-[11px] font-medium text-slate-700">{target.name}</div>
                    <p className="text-[11px] text-slate-500 line-clamp-2 leading-relaxed">
                      {target.bindingPocketNote}
                    </p>
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => handleSelectTarget(target)}
                        className="px-2.5 py-1 text-[11px] font-medium text-white bg-blue-700 hover:bg-blue-800 rounded cursor-pointer"
                      >
                        {copy.loadTargetBtn}
                      </button>
                      <a
                        href={`https://www.uniprot.org/uniprotkb/${target.uniprotId}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[11px] font-mono text-blue-700 hover:underline inline-flex items-center gap-1"
                      >
                        <span>UniProtKB</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
