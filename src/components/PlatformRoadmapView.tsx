import React, { useEffect, useMemo, useState } from 'react';
import { Check, Copy, FileCode2, Tag } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { ADVANCED_TRANSLATIONS } from '../i18n/advancedTranslations';
import {
  APP_VERSION,
  VERSION_SECTION_COPY,
  VERSION_UP_NOTES,
} from '../data/versionNotes';
import {
  getLocalizedGcpLayers,
  getLocalizedRoadmap,
  getLocalizedWeek1Checklist,
} from '../i18n/localizedDatasets';
import { translateAgentStatus } from '../i18n/translations';
import type { ResearchProjectRun } from '../scientific/types';
import { SystemHealthSelfCheckCard } from './SystemHealthSelfCheckCard';

interface PlatformRoadmapViewProps {
  currentRun: ResearchProjectRun;
}

type BqTableKey = 'molecules' | 'proteins' | 'predictions' | 'research_documents' | 'agent_executions';

const STORAGE_KEY = 'drugdiscovery_week1_checklist_v1';

export const PlatformRoadmapView: React.FC<PlatformRoadmapViewProps> = ({
  currentRun,
}) => {
  const { locale, t } = useI18n();
  const repoT = ADVANCED_TRANSLATIONS[locale].repoFiles;
  const verCopy = VERSION_SECTION_COPY[locale];
  const gcpLayers = useMemo(() => getLocalizedGcpLayers(locale), [locale]);
  const roadmap = useMemo(() => getLocalizedRoadmap(locale), [locale]);
  const week1Checklist = useMemo(() => getLocalizedWeek1Checklist(locale), [locale]);

  const [selectedLayerId, setSelectedLayerId] = useState(gcpLayers[0].id);
  const [activeBqTable, setActiveBqTable] = useState<BqTableKey>('molecules');
  const [checkedIds, setCheckedIds] = useState<string[]>(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore storage failure
    }
    return ['w1-5', 'w1-6', 'w1-7', 'w1-8'];
  });
  const [copiedChecklist, setCopiedChecklist] = useState(false);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(checkedIds));
    } catch {
      // ignore
    }
  }, [checkedIds]);

  const toggleChecklist = (id: string) => {
    setCheckedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleCopyChecklist = () => {
    const text = week1Checklist
      .map((item) => {
        const mark = checkedIds.includes(item.id) ? '[x]' : '[ ]';
        return `${mark} ${item.text} (${item.category})`;
      })
      .join('\n');
    navigator.clipboard?.writeText(
      `Week 1 Checklist (${checkedIds.length}/${week1Checklist.length})\n${text}`
    );
    setCopiedChecklist(true);
    setTimeout(() => setCopiedChecklist(false), 1800);
  };

  const activeLayer =
    gcpLayers.find((l) => l.id === selectedLayerId) ?? gcpLayers[0];

  const practiceSeparator = locale === 'en' ? ', ' : '、';

  return (
    <div className="space-y-8">
      <div className="border-b border-slate-200 pb-5 space-y-1.5 max-w-3xl">
        <p className="text-xs font-medium text-slate-500">
          {t.platform.kicker}
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
          {t.platform.title}
        </h1>
        <p className="text-sm text-slate-600 leading-relaxed">
          {t.platform.subtitle}
        </p>
      </div>

      {/* 0. v1.34.0 Live Scientific API Connectivity & Modular Router Self-Check */}
      <SystemHealthSelfCheckCard />

      {/* 1. Interactive 5-Layer GCP Architecture */}
      <section
        aria-label={t.platform.sec01Title}
        className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
      >
        <div className="lg:col-span-5 space-y-2">
          <h2 className="text-sm font-semibold text-slate-900 mb-3">
            {t.platform.sec01Title}
          </h2>
          {gcpLayers.map((layer) => {
            const active = layer.id === activeLayer.id;
            return (
              <button
                key={layer.id}
                type="button"
                onClick={() => setSelectedLayerId(layer.id)}
                className={`w-full text-left p-4 rounded-lg border transition-colors cursor-pointer ${
                  active
                    ? 'bg-white border-blue-600'
                    : 'bg-white border-slate-200 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs font-mono font-semibold text-blue-700">
                    Layer {layer.layerNumber}
                  </span>
                  <span className="text-[11px] text-slate-400">
                    {layer.services.length} {t.platform.servicesCountUnit}
                  </span>
                </div>
                <div className="text-sm font-semibold text-slate-900 mt-1">
                  {layer.title}
                </div>
                <div className="text-xs text-slate-500 mt-0.5">{layer.subtitle}</div>
              </button>
            );
          })}
        </div>

        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-6 space-y-5">
          <div className="border-b border-slate-100 pb-3">
            <div className="text-xs font-mono text-blue-700 font-semibold">
              Layer {activeLayer.layerNumber}
            </div>
            <h3 className="text-lg font-semibold text-slate-900 mt-0.5">
              {activeLayer.title}
            </h3>
            <p className="text-xs text-slate-600 mt-1">{activeLayer.designPrinciple}</p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] text-slate-500">
                  <th className="py-2 pr-3">{t.platform.colGcpService}</th>
                  <th className="py-2 px-3">{t.platform.colResponsibility}</th>
                  <th className="py-2 pl-3 text-right">{t.platform.colStage}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activeLayer.services.map((svc) => (
                  <tr key={svc.name}>
                    <td className="py-2.5 pr-3 font-mono font-medium text-slate-900 whitespace-nowrap">
                      {svc.name}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600">{svc.responsibility}</td>
                    <td className="py-2.5 pl-3 text-right text-slate-500 whitespace-nowrap">
                      {svc.tier}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="space-y-1.5">
            <div className="text-xs font-medium text-slate-700">
              {t.platform.cliTitle}
            </div>
            <pre className="p-3.5 bg-slate-900 text-slate-100 text-xs font-mono rounded-md overflow-x-auto leading-relaxed">
              {activeLayer.cliSnippet}
            </pre>
          </div>
        </div>
      </section>

      {/* 2. Live BigQuery Schema Explorer populated with current session data */}
      <section
        aria-label={t.platform.sec02TitlePrefix}
        className="bg-white border border-slate-200 rounded-lg p-6 space-y-4"
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {t.platform.sec02TitlePrefix} (<span className="font-mono">molecular_data</span>)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {t.platform.sec02Subtitle}
            </p>
          </div>

          <div
            role="tablist"
            aria-label={t.platform.bqTabsAria}
            className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-md"
          >
            {(
              [
                ['molecules', `molecules (${currentRun.evaluations.length})`],
                ['proteins', 'proteins (1)'],
                ['predictions', `predictions (${currentRun.evaluations.length * 2})`],
                ['research_documents', `research_documents (${currentRun.retrievedDocuments.length})`],
                ['agent_executions', `agent_executions (${currentRun.agentLogs.length})`],
              ] as [BqTableKey, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={activeBqTable === key}
                onClick={() => setActiveBqTable(key)}
                className={`px-2.5 py-1 text-xs font-mono rounded transition-colors cursor-pointer whitespace-nowrap ${
                  activeBqTable === key
                    ? 'bg-white text-slate-900 shadow-xs font-medium'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-md">
          {activeBqTable === 'molecules' && (
            <table className="w-full text-left border-collapse text-xs font-mono">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] text-slate-500">
                  <th className="py-2 px-3">molecule_id</th>
                  <th className="py-2 px-3">canonical_smiles</th>
                  <th className="py-2 px-3 text-right">molecular_weight</th>
                  <th className="py-2 px-3 text-right">logp</th>
                  <th className="py-2 px-3 text-right">tpsa</th>
                  <th className="py-2 px-3">created_at</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {currentRun.evaluations.map((e) => (
                  <tr key={e.moleculeId}>
                    <td className="py-2 px-3 text-slate-900">{e.moleculeId}</td>
                    <td className="py-2 px-3 text-slate-600 max-w-[260px] truncate">{e.smiles}</td>
                    <td className="py-2 px-3 text-right">{e.descriptors.molecularWeight.toFixed(2)}</td>
                    <td className="py-2 px-3 text-right">{e.descriptors.logP.toFixed(2)}</td>
                    <td className="py-2 px-3 text-right">{e.descriptors.tpsa.toFixed(2)}</td>
                    <td className="py-2 px-3 text-slate-500">{currentRun.createdAt.slice(0, 19)}Z</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {activeBqTable === 'proteins' && (
            <table className="w-full text-left border-collapse text-xs font-mono">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] text-slate-500">
                  <th className="py-2 px-3">protein_id</th>
                  <th className="py-2 px-3">uniprot_id</th>
                  <th className="py-2 px-3">structure_source</th>
                  <th className="py-2 px-3">structure_uri</th>
                  <th className="py-2 px-3">sequence (prefix)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="py-2 px-3 text-slate-900">{currentRun.target.targetId}</td>
                  <td className="py-2 px-3">{currentRun.target.uniprotId}</td>
                  <td className="py-2 px-3">{currentRun.target.structureSource}</td>
                  <td className="py-2 px-3 text-slate-600">
                    gs://drug-discovery-ai-data/structures/{currentRun.target.pdbId}.pdb
                  </td>
                  <td className="py-2 px-3 text-slate-500 max-w-[240px] truncate">
                    {currentRun.target.sequencePreview.slice(0, 48)}...
                  </td>
                </tr>
              </tbody>
            </table>
          )}

          {activeBqTable === 'predictions' && (
            <table className="w-full text-left border-collapse text-xs font-mono">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] text-slate-500">
                  <th className="py-2 px-3">prediction_id</th>
                  <th className="py-2 px-3">molecule_id</th>
                  <th className="py-2 px-3">model_name</th>
                  <th className="py-2 px-3">model_version</th>
                  <th className="py-2 px-3">task</th>
                  <th className="py-2 px-3 text-right">predicted_value</th>
                  <th className="py-2 px-3 text-right">uncertainty</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {currentRun.evaluations.flatMap((e) => [
                  <tr key={`${e.moleculeId}-esol`}>
                    <td className="py-2 px-3">PRED-{e.moleculeId}-ESOL</td>
                    <td className="py-2 px-3">{e.moleculeId}</td>
                    <td className="py-2 px-3">{e.esol.modelName}</td>
                    <td className="py-2 px-3 text-slate-500">{e.esol.modelVersion}</td>
                    <td className="py-2 px-3">ESOL_LogS</td>
                    <td className="py-2 px-3 text-right">{e.esol.logS.toFixed(2)}</td>
                    <td className="py-2 px-3 text-right">±{e.esol.uncertainty.toFixed(2)}</td>
                  </tr>,
                  <tr key={`${e.moleculeId}-tox`}>
                    <td className="py-2 px-3">PRED-{e.moleculeId}-TOX</td>
                    <td className="py-2 px-3">{e.moleculeId}</td>
                    <td className="py-2 px-3">{e.tox21.modelName}</td>
                    <td className="py-2 px-3 text-slate-500">{e.tox21.modelVersion}</td>
                    <td className="py-2 px-3">Tox21_Risk</td>
                    <td className="py-2 px-3 text-right">{e.tox21.overallRiskScore.toFixed(3)}</td>
                    <td className="py-2 px-3 text-right">±{e.tox21.uncertainty.toFixed(3)}</td>
                  </tr>,
                ])}
              </tbody>
            </table>
          )}

          {activeBqTable === 'research_documents' && (
            <table className="w-full text-left border-collapse text-xs font-mono">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] text-slate-500">
                  <th className="py-2 px-3">document_id</th>
                  <th className="py-2 px-3">source</th>
                  <th className="py-2 px-3">pmid</th>
                  <th className="py-2 px-3">target_id</th>
                  <th className="py-2 px-3">chunk_id</th>
                  <th className="py-2 px-3 text-right">year</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {currentRun.retrievedDocuments.map((d) => (
                  <tr key={d.documentId}>
                    <td className="py-2 px-3">{d.documentId}</td>
                    <td className="py-2 px-3">{d.source}</td>
                    <td className="py-2 px-3">{d.pmid}</td>
                    <td className="py-2 px-3">{d.targetId}</td>
                    <td className="py-2 px-3">{d.chunkId}</td>
                    <td className="py-2 px-3 text-right">{d.publicationYear}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {activeBqTable === 'agent_executions' && (
            <table className="w-full text-left border-collapse text-xs font-mono">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] text-slate-500">
                  <th className="py-2 px-3">execution_id</th>
                  <th className="py-2 px-3">research_id</th>
                  <th className="py-2 px-3">agent_id</th>
                  <th className="py-2 px-3">tool_name</th>
                  <th className="py-2 px-3 text-right">duration_ms</th>
                  <th className="py-2 px-3">status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {currentRun.agentLogs.map((l) => (
                  <tr key={l.executionId}>
                    <td className="py-2 px-3">{l.executionId}</td>
                    <td className="py-2 px-3">{l.researchId}</td>
                    <td className="py-2 px-3">{l.agentName}</td>
                    <td className="py-2 px-3">{l.toolName}</td>
                    <td className="py-2 px-3 text-right">{l.durationMs}</td>
                    <td className="py-2 px-3 font-sans">{translateAgentStatus(l.status, locale)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {/* 3. Interactive Week 1 Checklist & 8-Week Roadmap */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section
          aria-label={t.platform.sec03Title}
          className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-6 space-y-4"
        >
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                {t.platform.sec03Title}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                {t.platform.completedPrefix} {checkedIds.length} / {week1Checklist.length} {t.platform.completedSuffix}
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopyChecklist}
              className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-md inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              {copiedChecklist ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copiedChecklist ? t.platform.copied : t.platform.copyChecklist}</span>
            </button>
          </div>

          <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-blue-700 transition-all duration-200"
              style={{
                width: `${(checkedIds.length / week1Checklist.length) * 100}%`,
              }}
            />
          </div>

          <ul className="divide-y divide-slate-100">
            {week1Checklist.map((item) => {
              const checked = checkedIds.includes(item.id);
              return (
                <li key={item.id} className="py-2.5">
                  <label className="flex items-start gap-2.5 cursor-pointer text-xs">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleChecklist(item.id)}
                      className="mt-0.5 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                    />
                    <span className="flex-1">
                      <span
                        className={
                          checked ? 'line-through text-slate-400' : 'text-slate-800'
                        }
                      >
                        {item.text}
                      </span>
                      <span className="text-slate-400 ml-2">· {item.category}</span>
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        </section>

        <section
          aria-label={t.platform.sec04Title}
          className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-6 space-y-4"
        >
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {t.platform.sec04Title}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {t.platform.sec04Subtitle}
            </p>
          </div>

          <div className="divide-y divide-slate-100">
            {roadmap.map((wk) => (
              <div key={wk.week} className="py-3 grid grid-cols-1 sm:grid-cols-12 gap-2 text-xs">
                <div className="sm:col-span-3">
                  <div className="font-mono font-semibold text-blue-700">
                    Week {wk.week} · {wk.phaseLabel}
                  </div>
                  <div className="font-semibold text-slate-900 mt-0.5">{wk.title}</div>
                </div>
                <div className="sm:col-span-6 space-y-1 text-slate-600">
                  <div>
                    <span className="text-slate-400">{t.platform.stackLabel}</span>
                    {wk.learn.join(' · ')}
                  </div>
                  <div>
                    <span className="text-slate-400">{t.platform.practiceLabel}</span>
                    {wk.practice.join(practiceSeparator)}
                  </div>
                </div>
                <div className="sm:col-span-3 sm:text-right space-y-1">
                  <div className="font-medium text-slate-900">{wk.deliverable}</div>
                  <div className="text-[11px] text-slate-400">{wk.resource}</div>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* 4. Generated Repository Engineering, GCP Deploy & Python AI4S Codebase */}
      <section
        aria-label={repoT.title}
        className="bg-white border border-slate-200 rounded-lg p-6 space-y-4"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">{repoT.title}</h2>
            <p className="text-xs text-slate-500 mt-0.5">{repoT.subtitle}</p>
          </div>
          <span className="text-xs font-mono text-emerald-700">● {repoT.copyPathHint}</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          {[
            { path: 'CHANGELOG.md', desc: `Version Up Notes & Release History (v1.0.0 → ${APP_VERSION})` },
            { path: 'README.md', desc: 'GitHub Architecture, Quick Start & GCP Deployment Guide' },
            { path: 'Dockerfile & .dockerignore', desc: 'Multi-stage Node 22 Cloud Run production container' },
            { path: 'deploy/cloudrun-deploy.sh', desc: 'Automated Cloud Build + Artifact Registry + Cloud Run deploy' },
            { path: 'deploy/bigquery_schema.sql', desc: 'BigQuery molecular_data analytical warehouse DDL' },
            { path: 'firestore.rules & firebase-blueprint.json', desc: 'Owner-scoped Cloud Firestore security rules & schema' },
            { path: 'python_ai4s/molecule_api/main.py', desc: 'FastAPI + RDKit descriptor & Morgan FP service' },
            { path: 'python_ai4s/ml_pipeline/train_esol_tox21.py', desc: 'DeepChem MoleculeNet scaffold-split RF trainer & AD' },
            { path: 'python_ai4s/adk_agents/drug_discovery_agent.py', desc: 'Google ADK Supervisor + Specialist Agents pipeline' },
            { path: 'python_ai4s/tests/test_molecule_api.py', desc: 'Pytest suite for RDKit validation & Tanimoto API' },
          ].map((item) => (
            <div
              key={item.path}
              className="p-3 bg-slate-50 border border-slate-200 rounded-md flex items-start gap-2.5"
            >
              <FileCode2 className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <div className="font-mono font-semibold text-slate-900 truncate">{item.path}</div>
                <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">{item.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 5. Version Up Notes (Release History) */}
      <section
        aria-label={verCopy.title}
        data-testid="version-up-notes-section"
        className="bg-white border border-slate-200 rounded-lg p-6 space-y-4"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-start gap-2.5">
            <Tag className="w-4 h-4 text-blue-700 mt-0.5 shrink-0" />
            <div>
              <h2 className="text-base font-semibold text-slate-900">{verCopy.title}</h2>
              <p className="text-xs text-slate-500 mt-0.5">{verCopy.subtitle}</p>
            </div>
          </div>
          <span className="text-xs font-mono font-semibold text-blue-700">
            {verCopy.currentLabel}: {APP_VERSION}
          </span>
        </div>

        <div className="divide-y divide-slate-100">
          {VERSION_UP_NOTES.map((note, idx) => (
            <div key={note.version} className="py-4 first:pt-1 last:pb-1 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span
                    className={`font-mono text-sm font-bold ${
                      idx === 0 ? 'text-blue-700' : 'text-slate-900'
                    }`}
                  >
                    {note.version}
                  </span>
                  <span className="text-[11px] font-medium text-slate-600 bg-slate-100 border border-slate-200 rounded px-2 py-0.5">
                    {note.tag[locale]}
                  </span>
                </div>
                <span className="text-xs font-mono text-slate-400">{note.date}</span>
              </div>
              <p className="text-xs font-medium text-slate-800">{note.summary[locale]}</p>
              <ul className="space-y-1 pl-4 list-disc text-xs text-slate-600 leading-relaxed">
                {note.highlights[locale].map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
