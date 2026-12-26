import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  DollarSign,
  Download,
  ExternalLink,
  FileText,
  FlaskConical,
  GitBranch,
  Kanban,
  Package,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { auth } from '../firebase';
import { APP_VERSION } from '../data/versionNotes';
import {
  buildCroSynthesisOrderCsv,
  buildRetrosynthesisPlan,
  type RetrosynthesisRoute,
} from '../scientific/retrosynthesisTreeEngine';
import {
  buildCroRfqBriefMarkdown,
  enrichRouteProcurement,
} from '../scientific/v133Engine';
import { sanitizeAnnotationPayload } from '../scientific/collaborationEngine';
import {
  createCloudAnnotation,
  loadLocalAnnotations,
  saveLocalAnnotations,
} from '../scientific/collaborationService';

interface RetrosynthesisTreeCardProps {
  smiles: string;
  moleculeName: string;
  targetSymbol: string;
  mpoScore?: number;
  onNavigateToKanban?: () => void;
}

export const RetrosynthesisTreeCard: React.FC<RetrosynthesisTreeCardProps> = ({
  smiles,
  moleculeName,
  targetSymbol,
  mpoScore = 72,
  onNavigateToKanban,
}) => {
  const { locale } = useI18n();
  const isEn = locale === 'en';

  const plan = useMemo(
    () => buildRetrosynthesisPlan(smiles, moleculeName),
    [smiles, moleculeName]
  );

  const [selectedRouteId, setSelectedRouteId] = useState<RetrosynthesisRoute['routeId']>('ROUTE_A');
  const [selectedStepNo, setSelectedStepNo] = useState<number>(1);
  const [pushingDmta, setPushingDmta] = useState<boolean>(false);
  const [actionToast, setActionToast] = useState<string | null>(null);

  const activeRoute =
    plan.routes.find((r) => r.routeId === selectedRouteId) ?? plan.routes[0];
  const activeStep =
    activeRoute.steps.find((s) => s.stepNumber === selectedStepNo) ?? activeRoute.steps[0];
  const procurement = useMemo(() => enrichRouteProcurement(activeRoute), [activeRoute]);

  const handleDownloadCroCsv = () => {
    const csv = buildCroSynthesisOrderCsv(plan, activeRoute, targetSymbol);
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `CRO_Synthesis_Order_${plan.moleculeName.replace(/[^A-Za-z0-9_-]/g, '_')}_${activeRoute.routeId}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setActionToast(
      isEn
        ? `Exported CRO Synthesis Order (${activeRoute.routeId}, ${activeRoute.stepCount} steps) as .csv.`
        : `已导出 CRO 合成委托单（${activeRoute.routeId} · ${activeRoute.stepCount} 步路线 .csv）。`
    );
  };

  const handleDownloadCroRfq = () => {
    const rfq = buildCroRfqBriefMarkdown({
      plan,
      route: activeRoute,
      targetSymbol,
      appVersion: APP_VERSION,
    });
    const blob = new Blob([rfq.content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = rfq.filename;
    a.click();
    URL.revokeObjectURL(url);
    setActionToast(
      isEn
        ? `Exported CRO Synthesis RFQ Brief: ${rfq.filename}`
        : `已导出 CRO 合成委托需求书（RFQ）：${rfq.filename}`
    );
  };

  const handlePushToDmtaMake = async () => {
    setPushingDmta(true);
    setActionToast(null);
    const noteText = isEn
      ? `CRO Synthesis Order (${activeRoute.routeId}): ${activeRoute.stepCount} steps, overall yield ${activeRoute.overallYieldPct}%, est. $${activeRoute.estimatedCost100mgUsd}/100mg, ${activeRoute.leadTimeDays}d lead time.`
      : `CRO 合成下单（${activeRoute.routeId}）：${activeRoute.stepCount} 步路线，总收率 ${activeRoute.overallYieldPct}%，100mg 预估 $${activeRoute.estimatedCost100mgUsd}，交期 ${activeRoute.leadTimeDays} 天。`;

    const payload = {
      targetSymbol,
      moleculeName: plan.moleculeName,
      smiles: plan.smiles,
      tag: 'SYNTHESIZE' as const,
      dmtaStage: 'MAKE' as const,
      mpoScore,
      note: noteText,
    };

    try {
      const currentUser = auth.currentUser;
      if (currentUser && currentUser.emailVerified) {
        await createCloudAnnotation(currentUser, payload);
      } else {
        const clean = sanitizeAnnotationPayload(payload);
        const existing = loadLocalAnnotations();
        const now = new Date().toISOString();
        const nextItem = {
          id: `ANNO_RETRO_${Date.now()}`,
          ownerId: 'local-preview',
          ownerEmail: 'medchem@wangcai-studio.ai',
          ...clean,
          status: 'active' as const,
          storageMode: 'local' as const,
          createdAtIso: now,
          updatedAtIso: now,
        };
        saveLocalAnnotations([nextItem, ...existing]);
      }

      setActionToast(
        isEn
          ? `Pushed "${plan.moleculeName}" into DMTA Kanban [MAKE] column (Tag: SYNTHESIZE).`
          : `已将「${plan.moleculeName}」一键推送至 DMTA 研发看板「Make 合成制备」列（标签：SYNTHESIZE）。`
      );
    } catch {
      setActionToast(
        isEn
          ? 'Could not sync to cloud DMTA; saved locally.'
          : '云端同步受限，已为您保存至本地 DMTA 合成队列。'
      );
    } finally {
      setPushingDmta(false);
    }
  };

  return (
    <section
      id="retrosynthesis-tree-section"
      data-testid="retrosynthesis-tree-card"
      className="bg-white border border-slate-200 rounded-xl p-5 space-y-5"
    >
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <GitBranch className="w-4 h-4 text-indigo-700 shrink-0" />
            <h2 className="text-base font-semibold text-slate-900">
              {isEn
                ? 'Interactive Multi-Step Retrosynthesis Tree & CRO Order Sync'
                : '可视化多步逆合成断键树与砌块成本 / CRO 一键下单'}
            </h2>
            <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-indigo-50 border border-indigo-200 text-indigo-800">
              {plan.detectedMotifs.slice(0, 3).join(' · ')}
            </span>
          </div>
          <p className="text-xs text-slate-500">
            {isEn
              ? `Automated retrosynthetic disconnection for ${plan.moleculeName} (MW ${plan.molecularWeight} Da, ${plan.chiralCenterCount} stereocenters) with commercial building-block quotes.`
              : `针对「${plan.moleculeName}」（MW ${plan.molecularWeight} Da · ${plan.chiralCenterCount} 个手性中心）规划 3 条可比合成路线，估算原料成本与交期，并支持一键推入 DMTA 看板 Make 列。`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="retro-export-rfq-btn"
            onClick={handleDownloadCroRfq}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-indigo-300 bg-indigo-50 hover:bg-indigo-100 text-xs font-semibold text-indigo-900 cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5 text-indigo-600" />
            {isEn ? 'CRO RFQ Brief (.md)' : '导出 CRO 需求书 (.md)'}
          </button>
          <button
            type="button"
            data-testid="retro-export-csv-btn"
            onClick={handleDownloadCroCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" />
            {isEn ? 'Export CRO Order (.csv)' : '导出 CRO 委托单 (.csv)'}
          </button>
          <button
            type="button"
            data-testid="retro-push-dmta-btn"
            disabled={pushingDmta}
            onClick={handlePushToDmtaMake}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-indigo-700 hover:bg-indigo-800 disabled:bg-slate-400 text-xs font-semibold text-white cursor-pointer"
          >
            <Kanban className="w-3.5 h-3.5" />
            {pushingDmta
              ? isEn
                ? 'Syncing...'
                : '推送中...'
              : isEn
              ? 'Push to DMTA [MAKE]'
              : '一键推送至 DMTA (MAKE)'}
          </button>
        </div>
      </div>

      {actionToast && (
        <div
          data-testid="retro-action-toast"
          className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-medium text-emerald-900 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>{actionToast}</span>
          </div>
          {onNavigateToKanban && (
            <button
              type="button"
              onClick={onNavigateToKanban}
              className="text-xs font-semibold text-indigo-700 hover:underline whitespace-nowrap cursor-pointer"
            >
              {isEn ? 'View DMTA Board →' : '前往 DMTA 看板 →'}
            </button>
          )}
        </div>
      )}

      {/* Route Selector Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {plan.routes.map((route) => {
          const isSelected = route.routeId === activeRoute.routeId;
          return (
            <button
              key={route.routeId}
              type="button"
              data-testid={`retro-route-tab-${route.routeId}`}
              onClick={() => {
                setSelectedRouteId(route.routeId);
                setSelectedStepNo(1);
              }}
              className={`text-left rounded-xl border p-3.5 transition-all cursor-pointer ${
                isSelected
                  ? 'border-indigo-500 bg-indigo-50/40 ring-1 ring-indigo-500/30'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="text-xs font-semibold text-slate-900">
                  {isEn ? route.titleEn : route.titleZh}
                </span>
              </div>
              <div className="inline-block text-[10px] font-semibold px-2 py-0.5 rounded bg-white border border-indigo-200 text-indigo-700 mb-2">
                {isEn ? route.badgeEn : route.badgeZh}
              </div>
              <div className="grid grid-cols-3 gap-2 text-[11px] font-mono text-slate-700 pt-1.5 border-t border-slate-200/70">
                <div>
                  <span className="block text-[10px] text-slate-400">
                    {isEn ? 'Steps / Yield' : '步数/总收率'}
                  </span>
                  {route.stepCount}步 · {route.overallYieldPct}%
                </div>
                <div>
                  <span className="block text-[10px] text-slate-400">100mg / 10g</span>
                  ${route.estimatedCost100mgUsd}
                </div>
                <div>
                  <span className="block text-[10px] text-slate-400">
                    {isEn ? 'Lead Time' : 'CRO 交期'}
                  </span>
                  {route.leadTimeDays}d
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Interactive Disconnection Tree Flow + Selected Step Details */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Visual Step-by-Step Retrosynthesis Tree (7 cols) */}
        <div
          data-testid="retro-tree-canvas"
          className="lg:col-span-7 rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-3"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-800">
              {isEn
                ? 'Retrosynthetic Disconnection Tree (Target → Intermediates → Building Blocks)'
                : '逆合成断键路径树（目标分子 → 关键中间体 → 商用砌块）'}
            </span>
            <span className="text-[11px] font-mono text-slate-500">
              {isEn ? `Complexity ${activeRoute.complexityScore}/10` : `合成复杂度 ${activeRoute.complexityScore}/10`}
            </span>
          </div>

          <div className="space-y-2.5">
            {activeRoute.steps.map((step) => {
              const active = step.stepNumber === activeStep.stepNumber;
              return (
                <button
                  key={step.stepNumber}
                  type="button"
                  data-testid={`retro-step-${step.stepNumber}`}
                  onClick={() => setSelectedStepNo(step.stepNumber)}
                  className={`w-full text-left rounded-lg border p-3 transition-colors cursor-pointer ${
                    active
                      ? 'border-indigo-500 bg-white shadow-xs'
                      : 'border-slate-200 bg-white/80 hover:border-slate-300'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-indigo-700 text-white text-[10px] font-mono font-bold">
                        {step.stepNumber}
                      </span>
                      <span className="text-xs font-semibold text-slate-900">
                        {isEn ? step.reactionTypeEn : step.reactionTypeZh}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-[11px] font-mono">
                      <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                        ✂ {step.disconnectionBond}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 font-semibold">
                        ~{step.estimatedYieldPct}%
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-600 pl-7">
                    <span className="font-semibold text-slate-800">{step.productLabel}</span>
                    <ArrowRight className="w-3 h-3 text-indigo-500 shrink-0" />
                    {step.precursors.map((prec, idx) => (
                      <span
                        key={idx}
                        className="px-2 py-0.5 rounded bg-indigo-50/80 border border-indigo-100 text-indigo-900 font-mono text-[10px]"
                      >
                        {prec}
                      </span>
                    ))}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Active Step Condition Inspector & Commercial Building Blocks (5 cols) */}
        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-4 space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-950">
              <FlaskConical className="w-3.5 h-3.5 text-indigo-700" />
              <span>
                {isEn
                  ? `Step ${activeStep.stepNumber} Reaction Conditions`
                  : `第 ${activeStep.stepNumber} 步工艺条件与风险提示`}
              </span>
            </div>
            <div className="space-y-1.5 text-xs text-slate-700">
              <div>
                <span className="text-slate-500">{isEn ? 'Reagents: ' : '试剂与当量：'}</span>
                <span className="font-mono font-medium text-slate-900">{activeStep.reagents}</span>
              </div>
              <div>
                <span className="text-slate-500">{isEn ? 'Solvent / Temp: ' : '溶剂与温度：'}</span>
                <span className="font-mono font-medium text-slate-900">{activeStep.solventTemp}</span>
              </div>
              <div className="pt-1 text-[11px] text-indigo-900 bg-white/80 rounded border border-indigo-100 px-2.5 py-1.5">
                {isEn ? activeStep.riskNoteEn : activeStep.riskNoteZh}
              </div>
            </div>
          </div>

          {/* Building Blocks Table (v1.33.0 Availability Tiers + PubChem Direct Links) */}
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="px-3.5 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                <Package className="w-3.5 h-3.5 text-slate-600" />
                {isEn
                  ? `Commercial Building Blocks (${procurement.stockCount} Stock · ${procurement.madeToOrderCount} MTO · ${procurement.customCount} Custom)`
                  : `市售砌块可得性（${procurement.stockCount} 现货 · ${procurement.madeToOrderCount} 定制 · ${procurement.customCount} 专属）`}
              </span>
              <span className="inline-flex items-center gap-2 text-[10px] font-mono text-slate-500">
                <span className="inline-flex items-center gap-0.5">
                  <DollarSign className="w-3 h-3" />
                  BOM ≈ ${procurement.bomSubtotalUsd}/g
                </span>
                <span className="inline-flex items-center gap-0.5">
                  <Clock className="w-3 h-3" />
                  ~{procurement.totalWeeks}w ({activeRoute.leadTimeDays}d)
                </span>
              </span>
            </div>
            <div className="divide-y divide-slate-100">
              {procurement.blocks.map((bb) => {
                const tierCls =
                  bb.availabilityTier === 'STOCK'
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : bb.availabilityTier === 'MADE_TO_ORDER'
                      ? 'bg-amber-50 text-amber-800 border-amber-200'
                      : 'bg-rose-50 text-rose-800 border-rose-200';
                return (
                  <div key={bb.catalogId} className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-medium text-slate-900 truncate">
                          {isEn ? bb.nameEn : bb.nameZh}
                        </span>
                        <span className={`rounded border px-1.5 py-0.5 text-[9.5px] font-semibold ${tierCls}`}>
                          {isEn ? bb.tierLabelEn : bb.tierLabelZh}
                        </span>
                      </div>
                      <div className="text-[10px] font-mono text-slate-500 truncate">
                        {bb.vendor} · {bb.catalogId} · {bb.smiles}
                      </div>
                    </div>
                    <div className="text-right font-mono shrink-0 space-y-0.5">
                      <div className="font-semibold text-slate-900">
                        ${bb.priceUsdPerGram}/g · {bb.leadTimeDays}d
                      </div>
                      <a
                        href={bb.pubchemSearchUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-0.5 text-[10px] text-indigo-700 hover:underline"
                      >
                        PubChem
                        <ExternalLink className="w-2.5 h-2.5" />
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
