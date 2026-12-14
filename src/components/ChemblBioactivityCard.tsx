import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Database,
  ExternalLink,
  FlaskConical,
  Loader2,
  Microscope,
  Plus,
  Search,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { V111_COPY } from '../i18n/v111Translations';
import { V112_COPY } from '../i18n/v112Translations';
import type { WetLabMeasurement } from '../scientific/dmtaEngine';
import type { ProteinTarget } from '../scientific/types';

interface ChemblBioactivityRecord {
  activityId: string;
  chemblId: string;
  moleculeName: string;
  smiles: string;
  standardType: string;
  relation: string;
  standardValueNm: number;
  pchemblValue: number | null;
  assayType: string;
  targetName: string;
  documentYear: number | null;
  chemblUrl: string;
}

interface ChemblApiResponse {
  source: string;
  query: string;
  matchedTarget: {
    chemblId: string;
    prefName: string;
    organism: string;
  } | null;
  records: ChemblBioactivityRecord[];
  fetchedAt: string;
  error?: string;
}

interface ChemblBioactivityCardProps {
  target: ProteinTarget;
  activeMoleculeId: string;
  activeMoleculeName: string;
  wetLabMeasurements: WetLabMeasurement[];
  onUpdateWetLabMeasurements: (next: WetLabMeasurement[]) => void;
  onInspectMolecule: (smiles: string, name: string) => void;
  onAddCandidate?: (name: string, smiles: string) => string | null;
}

function isSafeChemblUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' && parsed.hostname === 'www.ebi.ac.uk';
  } catch {
    return false;
  }
}

export const ChemblBioactivityCard: React.FC<ChemblBioactivityCardProps> = ({
  target,
  activeMoleculeId,
  activeMoleculeName,
  wetLabMeasurements,
  onUpdateWetLabMeasurements,
  onInspectMolecule,
  onAddCandidate,
}) => {
  const { locale } = useI18n();
  const copy = V111_COPY[locale].chembl;
  const loopCopy = V112_COPY[locale].candidateLoop;

  const [query, setQuery] = useState(target.symbol);
  const [records, setRecords] = useState<ChemblBioactivityRecord[]>([]);
  const [matchedTarget, setMatchedTarget] = useState<ChemblApiResponse['matchedTarget']>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [calibratedActivityId, setCalibratedActivityId] = useState<string | null>(null);
  const [addedIds, setAddedIds] = useState<Record<string, boolean>>({});
  const [addFeedback, setAddFeedback] = useState<string | null>(null);

  useEffect(() => {
    setQuery(target.symbol);
  }, [target.symbol]);

  const executeSearch = async (term: string) => {
    const cleaned = term.trim();
    if (!cleaned) return;
    setIsLoading(true);
    setErrorMsg(null);
    setHasSearched(true);
    try {
      const resp = await fetch(`/api/external/chembl?q=${encodeURIComponent(cleaned)}`);
      const data = (await resp.json()) as ChemblApiResponse;
      if (!resp.ok) {
        setErrorMsg(data.error || `HTTP ${resp.status}`);
        setRecords([]);
        setMatchedTarget(null);
        return;
      }
      setRecords(Array.isArray(data.records) ? data.records : []);
      setMatchedTarget(data.matchedTarget ?? null);
    } catch {
      setErrorMsg('ChEMBL API request failed');
      setRecords([]);
      setMatchedTarget(null);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void executeSearch(query);
  };

  const handleFeedCalibration = (rec: ChemblBioactivityRecord) => {
    const existingIdx = wetLabMeasurements.findIndex((m) => m.moleculeId === activeMoleculeId);
    let next: WetLabMeasurement[];
    if (existingIdx >= 0) {
      next = wetLabMeasurements.map((m, idx) =>
        idx === existingIdx ? { ...m, measuredKiNm: rec.standardValueNm } : m
      );
    } else {
      next = [
        ...wetLabMeasurements,
        {
          moleculeId: activeMoleculeId,
          measuredKiNm: rec.standardValueNm,
          measuredLogS: null,
          measuredToxPct: null,
        },
      ];
    }
    onUpdateWetLabMeasurements(next);
    setCalibratedActivityId(rec.activityId);
  };

  return (
    <section
      data-testid="chembl-bioactivity-card"
      aria-label={copy.title}
      className="bg-white border border-slate-200 rounded-lg p-5 space-y-4"
    >
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Database className="w-4 h-4 text-indigo-700" />
            <h2 className="text-base font-semibold text-slate-900">{copy.title}</h2>
            {matchedTarget && (
              <span className="px-2 py-0.5 text-[11px] font-mono font-semibold rounded bg-indigo-50 text-indigo-800 border border-indigo-200">
                {matchedTarget.chemblId} · {matchedTarget.prefName}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500">{copy.subtitle}</p>
        </div>

        <button
          type="button"
          data-testid="chembl-quick-target-btn"
          disabled={isLoading}
          onClick={() => {
            setQuery(target.symbol);
            void executeSearch(target.symbol);
          }}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-indigo-50 hover:bg-indigo-100 disabled:opacity-50 text-indigo-800 border border-indigo-200 text-xs font-semibold transition-colors cursor-pointer self-start shrink-0"
        >
          <FlaskConical className="w-3.5 h-3.5" />
          {copy.quickTargetBtn} ({target.symbol})
        </button>
      </div>

      {/* Search Bar */}
      <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            data-testid="chembl-search-input"
            maxLength={80}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={copy.searchPlaceholder}
            className="w-full pl-8 pr-3 py-2 rounded-md border border-slate-300 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-600"
          />
        </div>
        <button
          type="submit"
          data-testid="chembl-search-btn"
          disabled={isLoading || !query.trim()}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-md bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-semibold transition-colors cursor-pointer shrink-0"
        >
          {isLoading ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              {copy.searchingBtn}
            </>
          ) : (
            <>
              <Search className="w-3.5 h-3.5" />
              {copy.searchBtn}
            </>
          )}
        </button>
      </form>

      {/* Error / Empty / Results */}
      {errorMsg && (
        <div className="rounded-md bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-800">
          {errorMsg}
        </div>
      )}

      {!hasSearched ? (
        <div className="rounded-md bg-slate-50 border border-slate-200 px-4 py-5 text-center text-xs text-slate-600">
          {copy.emptyPrompt}
        </div>
      ) : !isLoading && records.length === 0 && !errorMsg ? (
        <div className="rounded-md bg-slate-50 border border-slate-200 px-4 py-5 text-center text-xs text-slate-600">
          {copy.noResults}
        </div>
      ) : records.length > 0 ? (
        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table data-testid="chembl-results-table" className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] text-slate-500">
                <th className="py-2 px-3">{copy.colCompound}</th>
                <th className="py-2 px-3 whitespace-nowrap">{copy.colAssay}</th>
                <th className="py-2 px-3 text-right whitespace-nowrap">{copy.colValue}</th>
                <th className="py-2 px-3 text-right whitespace-nowrap">{copy.colPchembl}</th>
                <th className="py-2 px-3 text-right whitespace-nowrap">{copy.colYear}</th>
                <th className="py-2 px-3 text-right whitespace-nowrap">{copy.colAction}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {records.map((rec) => {
                const isCalibrated = calibratedActivityId === rec.activityId;
                return (
                  <tr key={rec.activityId} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-2.5 px-3 max-w-[280px]">
                      <div className="flex items-center gap-1.5">
                        <span className="font-semibold text-slate-900 truncate">
                          {rec.moleculeName}
                        </span>
                        {isSafeChemblUrl(rec.chemblUrl) && (
                          <a
                            href={rec.chemblUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-0.5 text-[10px] font-mono text-indigo-700 hover:underline shrink-0"
                          >
                            {rec.chemblId}
                            <ExternalLink className="w-2.5 h-2.5" />
                          </a>
                        )}
                      </div>
                      <div
                        title={rec.smiles}
                        className="text-[10px] font-mono text-slate-400 truncate mt-0.5"
                      >
                        {rec.smiles}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span className="px-1.5 py-0.5 text-[10px] font-mono font-semibold rounded bg-slate-100 text-slate-700 border border-slate-200">
                        {rec.standardType}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums text-slate-900 whitespace-nowrap">
                      {rec.relation !== '=' ? `${rec.relation} ` : ''}
                      {rec.standardValueNm.toFixed(2)} nM
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                      {rec.pchemblValue !== null ? rec.pchemblValue.toFixed(2) : '—'}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-500">
                      {rec.documentYear ?? '—'}
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleFeedCalibration(rec)}
                          title={activeMoleculeName}
                          className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold border transition-colors cursor-pointer ${
                            isCalibrated
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : 'bg-teal-50 hover:bg-teal-100 text-teal-800 border-teal-200'
                          }`}
                        >
                          {isCalibrated ? (
                            <>
                              <CheckCircle2 className="w-3 h-3" />
                              {copy.importedBadge}
                            </>
                          ) : (
                            <>
                              <FlaskConical className="w-3 h-3" />
                              {copy.importWetLabBtn}
                            </>
                          )}
                        </button>
                        {onAddCandidate && (
                          <button
                            type="button"
                            data-testid="chembl-add-candidate-btn"
                            onClick={() => {
                              const label =
                                rec.moleculeName === rec.chemblId
                                  ? rec.chemblId
                                  : `${rec.moleculeName} (${rec.chemblId})`;
                              const err = onAddCandidate(label, rec.smiles);
                              if (!err) {
                                setAddedIds((prev) => ({ ...prev, [rec.activityId]: true }));
                                setAddFeedback(`${label} — ${loopCopy.addedFragmentToast}`);
                              } else {
                                setAddFeedback(err);
                              }
                            }}
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold border transition-colors cursor-pointer ${
                              addedIds[rec.activityId]
                                ? 'bg-indigo-50 text-indigo-800 border-indigo-200'
                                : 'bg-slate-900 hover:bg-slate-800 text-white border-slate-900'
                            }`}
                          >
                            {addedIds[rec.activityId] ? (
                              <>
                                <CheckCircle2 className="w-3 h-3" />
                                {loopCopy.addedChemblBadge}
                              </>
                            ) : (
                              <>
                                <Plus className="w-3 h-3" />
                                {loopCopy.addChemblBtn}
                              </>
                            )}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onInspectMolecule(rec.smiles, rec.moleculeName)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 transition-colors cursor-pointer"
                        >
                          <Microscope className="w-3 h-3" />
                          {copy.inspectBtn}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}

      {addFeedback && (
        <div className="text-xs text-teal-800 bg-teal-50 border border-teal-200 rounded-md px-3 py-2">
          {addFeedback}
        </div>
      )}

      <p className="text-[11px] text-slate-500">{copy.sourceNote}</p>
    </section>
  );
};
