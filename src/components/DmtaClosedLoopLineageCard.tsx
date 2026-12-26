import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  CloudUpload,
  Download,
  FlaskConical,
  GitBranch,
  Loader2,
  PlusCircle,
  Sparkles,
  Star,
  TrendingUp,
  Upload,
} from 'lucide-react';
import { auth } from '../firebase';
import { Molecule2DViewer } from './Molecule2DViewer';
import { analyzeMolecule } from '../scientific/smiles';
import {
  analyzeWetLabResiduals,
  buildRootDmtaNode,
  generateDeterministicDmtaNextGen,
  type DmtaGenerationNode,
} from '../scientific/v132Engine';
import {
  parseDmtaLineageSnapshot,
  serializeDmtaLineageSnapshot,
} from '../scientific/v133Engine';
import {
  createCloudAnnotation,
  loadLocalAnnotations,
  saveLocalAnnotations,
} from '../scientific/collaborationService';
import { sanitizeAnnotationPayload } from '../scientific/collaborationEngine';
import type { WetLabMeasurement } from '../scientific/dmtaEngine';
import type { CandidateEvaluation, ProteinTarget } from '../scientific/types';

interface DmtaClosedLoopLineageCardProps {
  target: ProteinTarget;
  evaluations: CandidateEvaluation[];
  wetLabMeasurements: WetLabMeasurement[];
  onUpdateWetLabMeasurements: (next: WetLabMeasurement[]) => void;
  onAddCandidate?: (name: string, smiles: string) => string | null;
  locale: 'zh' | 'ja' | 'en';
}

export const DmtaClosedLoopLineageCard: React.FC<DmtaClosedLoopLineageCardProps> = ({
  target,
  evaluations,
  wetLabMeasurements,
  onUpdateWetLabMeasurements,
  onAddCandidate,
  locale,
}) => {
  const isEn = locale === 'en';
  const storageKey = `dd_dmta_lineage_v132_${target.symbol}`;

  const residualSummary = useMemo(
    () => analyzeWetLabResiduals(evaluations, wetLabMeasurements),
    [evaluations, wetLabMeasurements]
  );

  const rootCandidate = evaluations[0] ?? null;

  const [nodes, setNodes] = useState<DmtaGenerationNode[]>(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as DmtaGenerationNode[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore storage failure
    }
    return rootCandidate ? [buildRootDmtaNode(rootCandidate)] : [];
  });

  const [activeParentId, setActiveParentId] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSyncingCloud, setIsSyncingCloud] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [adoptedSmiles, setAdoptedSmiles] = useState<Record<string, boolean>>({});
  const importFileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!rootCandidate) return;
    setNodes((prev) => {
      if (prev.length > 0 && prev[0].smiles === rootCandidate.smiles) return prev;
      try {
        const raw = localStorage.getItem(storageKey);
        if (raw) {
          const parsed = JSON.parse(raw) as DmtaGenerationNode[];
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch {
        // ignore
      }
      return [buildRootDmtaNode(rootCandidate)];
    });
  }, [rootCandidate, storageKey]);

  useEffect(() => {
    if (nodes.length > 0) {
      try {
        localStorage.setItem(storageKey, JSON.stringify(nodes.slice(0, 24)));
      } catch {
        // ignore quota errors
      }
    }
  }, [nodes, storageKey]);

  const selectedParent = useMemo(() => {
    if (nodes.length === 0) return null;
    return nodes.find((n) => n.id === activeParentId) ?? nodes[nodes.length - 1];
  }, [nodes, activeParentId]);

  const maxGen = useMemo(
    () => nodes.reduce((m, n) => Math.max(m, n.generation), 0),
    [nodes]
  );

  const groupedByGen = useMemo(() => {
    const map = new Map<number, DmtaGenerationNode[]>();
    for (const n of nodes) {
      const list = map.get(n.generation) ?? [];
      list.push(n);
      map.set(n.generation, list);
    }
    return Array.from(map.entries()).sort((a, b) => a[0] - b[0]);
  }, [nodes]);

  const handleSeedDemoWetLab = () => {
    if (evaluations.length === 0) return;
    const seeded: WetLabMeasurement[] = evaluations.slice(0, 3).map((ev, idx) => ({
      moleculeId: ev.moleculeId,
      measuredKiNm: idx === 0 ? 22 : idx === 1 ? 185 : 1450,
      measuredLogS: Number((ev.esol.logS + (idx === 0 ? 0.3 : -0.4)).toFixed(2)),
      measuredToxPct: idx === 0 ? 12 : idx === 1 ? 38 : 74,
      dmtaRound: 1,
      assayNote: isEn ? 'Seeded Round-1 Wet-Lab IC50/ADMET' : '第1轮生化 IC50 与微粒体实测导入',
    }));
    onUpdateWetLabMeasurements(seeded);
    setStatusMessage(
      isEn
        ? `Loaded ${seeded.length} Round-1 wet-lab assay points into residual feedback loop.`
        : `已导入 ${seeded.length} 条第 1 轮湿实验实测数据，残差校准已就绪。`
    );
  };

  const handleRunNextGeneration = async () => {
    if (!selectedParent) return;
    setIsGenerating(true);
    setStatusMessage(null);
    const nextGen = selectedParent.generation + 1;

    try {
      const resp = await fetch('/api/dmta/next-generation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetSymbol: target.symbol,
          parentNode: selectedParent,
          residualSummary,
          nextGeneration: nextGen,
          locale,
        }),
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data = (await resp.json()) as {
        sourceMode: 'gemini-live' | 'deterministic-dmta';
        modelName?: string | null;
        nodes: DmtaGenerationNode[];
      };

      const incoming = Array.isArray(data.nodes) ? data.nodes : [];
      if (incoming.length > 0) {
        setNodes((prev) => [...prev, ...incoming]);
        setActiveParentId(incoming[0].id);
        setStatusMessage(
          isEn
            ? `Generated ${incoming.length} Gen ${nextGen} analogs conditioned on wet-lab residuals (${data.sourceMode === 'gemini-live' ? data.modelName ?? 'Gemini 4' : 'Deterministic DMTA'}).`
            : `已基于湿实验残差反馈完成 Gen ${nextGen} 闭环设计，新增 ${incoming.length} 个候选分子（${data.sourceMode === 'gemini-live' ? data.modelName ?? 'Gemini 4 实时设计' : '确定性 DMTA 进化引擎'}）。`
        );
      }
    } catch {
      const localNodes = generateDeterministicDmtaNextGen(
        selectedParent,
        residualSummary,
        target.symbol,
        nextGen
      );
      if (localNodes.length > 0) {
        setNodes((prev) => [...prev, ...localNodes]);
        setActiveParentId(localNodes[0].id);
        setStatusMessage(
          isEn
            ? `Generated ${localNodes.length} Gen ${nextGen} analogs via local deterministic DMTA engine.`
            : `已通过本地确定性 DMTA 引擎生成 ${localNodes.length} 个 Gen ${nextGen} 优化分子。`
        );
      }
    } finally {
      setIsGenerating(false);
    }
  };

  const handleExportLineageJson = () => {
    const snap = serializeDmtaLineageSnapshot({
      targetSymbol: target.symbol,
      nodes,
      wetLabCount: wetLabMeasurements.length,
    });
    const blob = new Blob([JSON.stringify(snap, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${new Date().toISOString().slice(0, 10)}_${target.symbol}_DMTA_Lineage_Gen${maxGen}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMessage(
      isEn
        ? `Exported DMTA lineage archive (${nodes.length} nodes, Gen 0–${maxGen}).`
        : `已导出完整 DMTA 谱系快照（${nodes.length} 个分子节点，Gen 0–${maxGen}）。`
    );
  };

  const handleImportLineageFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      const parsed = parseDmtaLineageSnapshot(content);
      if (parsed) {
        setNodes(parsed.nodes);
        setActiveParentId(parsed.nodes[parsed.nodes.length - 1].id);
        setStatusMessage(
          isEn
            ? `Restored DMTA lineage snapshot (${parsed.nodes.length} nodes for ${parsed.targetSymbol}).`
            : `已恢复 DMTA 进化谱系快照（共 ${parsed.nodes.length} 个节点，靶点 ${parsed.targetSymbol}）。`
        );
      } else {
        setStatusMessage(
          isEn ? 'Invalid DMTA lineage JSON file.' : '谱系快照格式无效，请选择导出的 DMTA JSON 文件。'
        );
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleSyncBestToCloud = async () => {
    if (!selectedParent) return;
    setIsSyncingCloud(true);
    const payload = {
      targetSymbol: target.symbol,
      moleculeName: `${selectedParent.name} [Gen ${selectedParent.generation}]`,
      smiles: selectedParent.smiles,
      tag: (selectedParent.generation > 0 ? 'LEAD' : 'REVIEWING') as 'LEAD' | 'REVIEWING',
      dmtaStage: 'ANALYZE' as const,
      mpoScore: selectedParent.mpoScore,
      note: `DMTA Gen ${selectedParent.generation} (${selectedParent.modificationTagZh}): pIC50 ${selectedParent.estimatedPic50}, MPO ${selectedParent.mpoScore}, Safety ${selectedParent.safetyStars}★ (${selectedParent.safetyAlerts}/8 ALERT).`,
    };
    try {
      const currentUser = auth.currentUser;
      if (currentUser && currentUser.emailVerified) {
        await createCloudAnnotation(currentUser, payload);
        setStatusMessage(
          isEn
            ? `Synced "${selectedParent.name}" (Gen ${selectedParent.generation}) to Firestore DMTA workspace.`
            : `已将「${selectedParent.name}」(Gen ${selectedParent.generation}) 同步至云端 Firestore DMTA 档案！`
        );
      } else {
        const clean = sanitizeAnnotationPayload(payload);
        const existing = loadLocalAnnotations();
        const now = new Date().toISOString();
        saveLocalAnnotations([
          {
            id: `DMTA_SYNC_${Date.now()}`,
            ownerId: 'local-preview',
            ownerEmail: 'medchem@wangcai-studio.ai',
            ...clean,
            status: 'active' as const,
            storageMode: 'local' as const,
            createdAtIso: now,
            updatedAtIso: now,
          },
          ...existing,
        ]);
        setStatusMessage(
          isEn
            ? `Saved "${selectedParent.name}" (Gen ${selectedParent.generation}) to local DMTA archive (sign in to sync to Firestore).`
            : `已将「${selectedParent.name}」(Gen ${selectedParent.generation}) 持久化至本地 DMTA 档案（登录后自动同步 Firestore 云端）。`
        );
      }
    } catch {
      setStatusMessage(
        isEn
          ? 'Cloud sync unavailable; lineage remains persisted in local storage.'
          : '云端暂不可达，当前谱系已自动持久化至本地浏览器存储。'
      );
    } finally {
      setIsSyncingCloud(false);
    }
  };

  if (!rootCandidate) return null;

  return (
    <section
      data-testid="dmta-closed-loop-lineage-card"
      className="rounded-xl border border-emerald-200/90 bg-white p-5 shadow-xs space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3.5">
        <div className="flex items-start gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white">
            <GitBranch className="h-4 w-4" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-bold text-slate-900">
                {isEn
                  ? 'Closed-Loop DMTA Wet-Lab Evolution & Lineage Tree (Gen N → Gen N+1)'
                  : '真实 DMTA 湿实验闭环进化与代际谱系树（Gen N → Gen N+1）'}
              </h3>
              <span className="rounded-md bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                Gen 0 → Gen {maxGen}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              {isEn
                ? 'Feeds real wet-lab prediction residuals, positive anchors, and off-target cliffs directly back into next-generation analog design.'
                : '自动汇总实测 IC50/ADMET 预测残差与脱靶悬崖，反哺下一代分子生成并追踪每步改动的效价、安全星级与 SA 净增益。'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={importFileRef}
            type="file"
            accept=".json"
            onChange={handleImportLineageFile}
            className="hidden"
            aria-label="Import DMTA lineage JSON"
          />
          <button
            type="button"
            data-testid="dmta-sync-cloud-btn"
            disabled={isSyncingCloud || !selectedParent}
            onClick={() => void handleSyncBestToCloud()}
            className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 px-2.5 py-1.5 text-xs font-medium text-emerald-900 cursor-pointer"
          >
            {isSyncingCloud ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <CloudUpload className="h-3.5 w-3.5 text-emerald-700" />
            )}
            {isEn ? 'Sync Cloud' : '云端归档节点'}
          </button>
          <button
            type="button"
            data-testid="dmta-export-lineage-btn"
            onClick={handleExportLineageJson}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 text-slate-500" />
            {isEn ? 'Snapshot' : '导出谱系'}
          </button>
          <button
            type="button"
            data-testid="dmta-import-lineage-btn"
            onClick={() => importFileRef.current?.click()}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5 text-slate-500" />
            {isEn ? 'Restore' : '恢复'}
          </button>
          {residualSummary.matchedCount === 0 && (
            <button
              type="button"
              data-testid="dmta-seed-wetlab-btn"
              onClick={handleSeedDemoWetLab}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              <FlaskConical className="h-3.5 w-3.5 text-emerald-600" />
              {isEn ? 'Load Demo Round-1 Assay' : '一键载入第1轮实测样本'}
            </button>
          )}
          <button
            type="button"
            data-testid="dmta-run-next-gen-btn"
            onClick={() => void handleRunNextGeneration()}
            disabled={isGenerating || !selectedParent}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs cursor-pointer"
          >
            {isGenerating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            <span>
              {isEn
                ? `Launch Gen ${(selectedParent?.generation ?? 0) + 1} from ${selectedParent?.name ?? 'Parent'}`
                : `基于湿实验残差发起 Gen ${(selectedParent?.generation ?? 0) + 1} 优化`}
            </span>
          </button>
        </div>
      </div>

      {/* Wet-Lab Residual Diagnosis Strip */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            {isEn ? 'Residual Calibration Bias' : '预测 vs 实测残差诊断'}
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="font-mono text-lg font-bold text-slate-900">
              {residualSummary.matchedCount > 0
                ? `${residualSummary.meanResidualPic50 >= 0 ? '+' : ''}${residualSummary.meanResidualPic50.toFixed(2)} pIC50`
                : '0 matched'}
            </span>
            <span className="text-[11px] text-slate-500">
              ({residualSummary.matchedCount} {isEn ? 'assayed' : '个已测分子'})
            </span>
          </div>
          <p className="mt-1 text-[11px] text-slate-600">
            {isEn ? residualSummary.systematicBiasLabelEn : residualSummary.systematicBiasLabelZh}
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 lg:col-span-2">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            {isEn ? 'Extracted Gen N+1 Conditioned Directives' : '自动提炼的下一代分子设计约束指令'}
          </div>
          <ul className="mt-1.5 space-y-1 text-xs text-slate-700">
            {(isEn ? residualSummary.designDirectivesEn : residualSummary.designDirectivesZh).map(
              (dir, idx) => (
                <li key={idx} className="flex items-start gap-1.5">
                  <TrendingUp className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  <span>{dir}</span>
                </li>
              )
            )}
          </ul>
        </div>
      </div>

      {statusMessage && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{statusMessage}</span>
        </div>
      )}

      {/* Lineage Tree Columns: Hit -> Gen 1 -> Gen 2 ... */}
      <div className="space-y-4">
        {groupedByGen.map(([gen, genNodes]) => (
          <div key={gen} className="space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
              <span className="rounded bg-slate-900 px-2 py-0.5 font-mono text-[11px] text-white">
                {gen === 0 ? 'Gen 0 · Hit/Parent' : `Gen ${gen} · DMTA Evolved`}
              </span>
              <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
              <span className="font-normal text-slate-500">
                {isEn
                  ? `${genNodes.length} molecule(s) — click any card to branch the next generation`
                  : `${genNodes.length} 个分子节点 — 点击任意节点可作为母体继续向下分支进化`}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
              {genNodes.map((node) => {
                const isSelected = selectedParent?.id === node.id;
                const isAdopted = Boolean(adoptedSmiles[node.smiles]);
                return (
                  <div
                    key={node.id}
                    data-testid={`dmta-node-g${node.generation}`}
                    className={`rounded-xl border p-3.5 transition-all ${
                      isSelected
                        ? 'border-emerald-500 bg-emerald-50/35 ring-1 ring-emerald-300'
                        : 'border-slate-200 bg-slate-50/40 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs font-bold text-slate-900">{node.name}</span>
                          <span className="rounded bg-white border border-slate-200 px-1.5 py-0.5 text-[10px] font-medium text-emerald-800">
                            {isEn ? node.modificationTagEn : node.modificationTagZh}
                          </span>
                        </div>
                        <div className="mt-0.5 truncate font-mono text-[10px] text-slate-500" title={node.smiles}>
                          {node.smiles}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveParentId(node.id)}
                        className={`shrink-0 rounded-md px-2 py-1 text-[10px] font-semibold border cursor-pointer ${
                          isSelected
                            ? 'bg-emerald-700 border-emerald-700 text-white'
                            : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {isSelected
                          ? isEn
                            ? 'Active Parent'
                            : '当前进化起点'
                          : isEn
                            ? 'Select Parent'
                            : '选为下轮起点'}
                      </button>
                    </div>

                    <div className="my-2 flex items-center justify-center rounded-lg border border-slate-100 bg-white p-1.5">
                      {(() => {
                        const parsedGraph = analyzeMolecule(node.smiles, { name: node.name });
                        return parsedGraph.success ? (
                          <Molecule2DViewer
                            graph={parsedGraph.graph}
                            title={node.name}
                            formula={parsedGraph.descriptors.formula}
                            heightClass="h-28"
                            compact
                          />
                        ) : (
                          <span className="font-mono text-[10px] text-slate-400">{node.smiles}</span>
                        );
                      })()}
                    </div>

                    {/* Delta Gain Badges */}
                    <div className="grid grid-cols-3 gap-1.5 text-center text-[11px]">
                      <div className="rounded-md bg-white border border-slate-200 px-1.5 py-1">
                        <div className="text-[10px] text-slate-500">pIC50</div>
                        <div className="font-mono font-bold text-slate-900">
                          {node.estimatedPic50}
                          {node.generation > 0 && (
                            <span
                              className={`ml-1 text-[10px] ${
                                node.deltaPic50 >= 0 ? 'text-emerald-600' : 'text-rose-600'
                              }`}
                            >
                              ({node.deltaPic50 >= 0 ? '+' : ''}
                              {node.deltaPic50})
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="rounded-md bg-white border border-slate-200 px-1.5 py-1">
                        <div className="text-[10px] text-slate-500">MPO</div>
                        <div className="font-mono font-bold text-slate-900">
                          {node.mpoScore}
                          {node.generation > 0 && (
                            <span
                              className={`ml-1 text-[10px] ${
                                node.deltaMpo >= 0 ? 'text-emerald-600' : 'text-rose-600'
                              }`}
                            >
                              ({node.deltaMpo >= 0 ? '+' : ''}
                              {node.deltaMpo})
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="rounded-md bg-white border border-slate-200 px-1.5 py-1">
                        <div className="text-[10px] text-slate-500">Safety</div>
                        <div className="inline-flex items-center justify-center gap-0.5 font-mono font-bold text-slate-900">
                          <Star className="h-3 w-3 fill-amber-400 text-amber-500" />
                          {node.safetyStars}
                          <span className="text-[10px] text-slate-500">({node.safetyAlerts}/8)</span>
                        </div>
                      </div>
                    </div>

                    <p className="mt-2 text-[11px] leading-relaxed text-slate-600">
                      {isEn ? node.rationaleEn : node.rationaleZh}
                    </p>

                    <div className="mt-2 flex items-center justify-between border-t border-slate-200/70 pt-2 text-[10px] text-slate-500">
                      <span className="font-mono">
                        MW {node.mw} · cLogP {node.logP} · SA {node.saScore}
                      </span>
                      {onAddCandidate && node.generation > 0 && (
                        <button
                          type="button"
                          disabled={isAdopted}
                          onClick={() => {
                            onAddCandidate(node.name, node.smiles);
                            setAdoptedSmiles((prev) => ({ ...prev, [node.smiles]: true }));
                          }}
                          className="inline-flex items-center gap-1 rounded bg-indigo-50 border border-indigo-200 px-2 py-0.5 font-semibold text-indigo-700 hover:bg-indigo-100 disabled:opacity-60 cursor-pointer"
                        >
                          <PlusCircle className="h-3 w-3" />
                          {isAdopted
                            ? isEn
                              ? 'Added'
                              : '已纳入工作台'
                            : isEn
                              ? 'Adopt to Workspace'
                              : '纳入当前工作台'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};
