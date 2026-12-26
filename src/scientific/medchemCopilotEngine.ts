import type { MultiAxisFilterCriteria } from './candidateFilterEngine';
import type { ProteinTarget, ResearchProjectRun } from './types';
import {
  runCrossTargetConsistencyAudit,
  type CrossTargetConsistencyReport,
} from './v129ReliabilityEngine';

export type CopilotAction =
  | {
      type: 'apply_filter';
      criteria: Partial<MultiAxisFilterCriteria>;
      label: string;
    }
  | {
      type: 'reset_filter';
      label: string;
    }
  | {
      type: 'open_compare';
      moleculeIds?: string[];
      label: string;
    }
  | {
      type: 'switch_target';
      targetSymbol: string;
      label: string;
    }
  | {
      type: 'open_docking';
      moleculeId?: string;
      label: string;
    }
  | {
      type: 'open_sketcher';
      moleculeId?: string;
      label: string;
    }
  | {
      type: 'open_boardroom';
      label: string;
    }
  | {
      type: 'open_pareto';
      label: string;
    }
  | {
      type: 'open_dmta_kanban';
      label: string;
    }
  | {
      type: 'open_sanitizer';
      label: string;
    };

export interface CopilotResponsePayload {
  reply: string;
  actions: CopilotAction[];
  citedMolecules: Array<{ moleculeId: string; name: string; score: number }>;
  citedPmids: string[];
  engineMode: 'gemini' | 'deterministic';
  modelName: string;
  consistencyAudit?: CrossTargetConsistencyReport;
}

function extractNumberAfter(text: string, patterns: RegExp[]): number | null {
  for (const re of patterns) {
    const m = text.match(re);
    if (m && m[1]) {
      const val = Number(m[1]);
      if (Number.isFinite(val)) return val;
    }
  }
  return null;
}

/**
 * Deterministic medicinal-chemistry command & SAR intent engine.
 * Parses Chinese/English natural-language commands into executable workspace actions
 * grounded in the live ResearchProjectRun evaluations and RAG citations.
 */
export function parseDeterministicCopilotIntent(
  prompt: string,
  run: ResearchProjectRun,
  availableTargets: ProteinTarget[],
  locale: 'zh' | 'ja' | 'en' = 'zh'
): CopilotResponsePayload {
  const isEn = locale === 'en';
  const raw = prompt.trim();
  const lower = raw.toLowerCase();
  const actions: CopilotAction[] = [];

  const evals = run.evaluations;
  const top3 = evals.slice(0, 3);
  const citedMolecules = top3.map((e) => ({
    moleculeId: e.moleculeId,
    name: e.name,
    score: Number(e.compositeScore.toFixed(1)),
  }));
  const citedPmids = run.retrievedDocuments
    .slice(0, 4)
    .map((d) => d.pmid)
    .filter(Boolean);

  // 0. Cross-target mechanism endpoint consistency audit intent (v1.29.0)
  const wantsConsistencyAudit =
    lower.includes('一致性') ||
    lower.includes('跨方向') ||
    lower.includes('跨靶点') ||
    lower.includes('校验') ||
    lower.includes('consistency') ||
    lower.includes('cross-target') ||
    lower.includes('endpoint audit') ||
    lower.includes('audit');

  if (wantsConsistencyAudit) {
    const audit = runCrossTargetConsistencyAudit(run, availableTargets);
    const statusLabel = isEn
      ? audit.overallStatus === 'CONSISTENT'
        ? 'CONSISTENT'
        : audit.overallStatus === 'CAUTION'
          ? 'CAUTION (Rank Inversion Detected)'
          : 'INCONSISTENT (Action Required)'
      : audit.overallStatus === 'CONSISTENT'
        ? '全项一致（PASS）'
        : audit.overallStatus === 'CAUTION'
          ? '主体一致 · 存在排序倒挂警示'
          : '检出跨方向冲突（需优先修复）';

    const auditLines: string[] = isEn
      ? [
          `Cross-Target Mechanism Endpoint Consistency Audit — **${run.target.symbol}** (${statusLabel}):`,
          audit.summaryEn,
          ...audit.findings.map(
            (f) => `• **[${f.severity}] ${f.dimensionEn}**: ${f.detailEn}`
          ),
        ]
      : [
          `已完成 **${run.target.symbol}** 跨方向机制终点一致性校验（结论：**${statusLabel}**）：`,
          audit.summaryZh,
          ...audit.findings.map(
            (f) => `• **[${f.severity}] ${f.dimensionZh}**：${f.detailZh}`
          ),
        ];

    const auditActions: CopilotAction[] = [
      {
        type: 'open_compare',
        moleculeIds: top3.map((e) => e.moleculeId),
        label: isEn
          ? 'Compare Top 3 Candidates Side-by-Side'
          : '横向对比 Top 3 候选体核验终点',
      },
      {
        type: 'open_pareto',
        label: isEn
          ? 'Inspect Pareto Frontier & MMP Trade-offs'
          : '进入帕累托前沿排查倒挂权衡',
      },
    ];
    if (audit.overallStatus === 'INCONSISTENT') {
      auditActions.push({
        type: 'open_sanitizer',
        label: isEn
          ? 'Open Sanitizer to Filter Conflicting Warheads'
          : '打开分子清洗管线剔除冲突结构',
      });
    }

    return {
      reply: auditLines.join('\n'),
      actions: auditActions,
      citedMolecules,
      citedPmids,
      engineMode: 'deterministic',
      modelName: 'Cross-Target Consistency Auditor v1.29',
      consistencyAudit: audit,
    };
  }

  // 1. Target switching intent
  const targetMatch = availableTargets.find((t) => {
    const sym = t.symbol.toLowerCase();
    const symRoot = sym.split(/\s|\(/)[0];
    return (
      (lower.includes('切换') ||
        lower.includes('switch') ||
        lower.includes('target') ||
        lower.includes('靶点') ||
        lower.includes('换到')) &&
      (lower.includes(sym) || (symRoot.length >= 3 && lower.includes(symRoot))) &&
      t.targetId !== run.target.targetId
    );
  });
  if (targetMatch) {
    actions.push({
      type: 'switch_target',
      targetSymbol: targetMatch.symbol,
      label: isEn ? `Switch Target → ${targetMatch.symbol}` : `切换靶点 → ${targetMatch.symbol}`,
    });
  }

  // 2. Multi-axis filter intent
  const filterPatch: Partial<MultiAxisFilterCriteria> = {};
  const maxMw = extractNumberAfter(raw, [
    /mw\s*(?:<=|<|小于|不超过)\s*(\d+(?:\.\d+)?)/i,
    /分子量\s*(?:<=|<|小于|不超过)\s*(\d+(?:\.\d+)?)/i,
  ]);
  if (maxMw !== null && maxMw >= 150 && maxMw <= 900) {
    filterPatch.maxMw = Math.round(maxMw);
  }

  const minLogS = extractNumberAfter(raw, [
    /logs\s*(?:>=|>|大于|高于)\s*(-?\d+(?:\.\d+)?)/i,
    /水溶性\s*(?:>=|>|大于|高于)\s*(-?\d+(?:\.\d+)?)/i,
  ]);
  if (minLogS !== null && minLogS >= -9 && minLogS <= 0) {
    filterPatch.minLogS = Number(minLogS.toFixed(1));
  }

  const maxTox = extractNumberAfter(raw, [
    /(?:tox21|tox|毒性|毒理)\s*(?:<=|<|小于|低于)\s*(\d+(?:\.\d+)?)\s*%?/i,
  ]);
  if (maxTox !== null && maxTox >= 5 && maxTox <= 100) {
    filterPatch.maxToxPct = Math.round(maxTox);
  }

  const minMoa = extractNumberAfter(raw, [
    /(?:moa|机制分?)\s*(?:>=|>|大于|高于)\s*(\d+(?:\.\d+)?)/i,
  ]);
  if (minMoa !== null && minMoa >= 0 && minMoa <= 100) {
    filterPatch.minMoaScore = Math.round(minMoa);
  }

  if (lower.includes('lipinski') || lower.includes('类药') || lower.includes('0违背') || lower.includes('0 违背')) {
    filterPatch.maxLipinskiViolations = 0;
  }

  // Recognize GCK 4 mM low-glucose safety request -> translate to strict MoA gate >= 65
  if ((lower.includes('4mm') || lower.includes('4 mm') || lower.includes('低糖') || lower.includes('hypoglycemia')) && filterPatch.minMoaScore === undefined) {
    filterPatch.minMoaScore = 65;
  }

  if (lower.includes('重置筛选') || lower.includes('清除筛选') || lower.includes('reset filter')) {
    actions.push({
      type: 'reset_filter',
      label: isEn ? 'Reset Candidate Pool Filters' : '重置候选池多维筛选',
    });
  } else if (Object.keys(filterPatch).length > 0) {
    const descParts: string[] = [];
    if (filterPatch.maxMw !== undefined) descParts.push(`MW≤${filterPatch.maxMw}`);
    if (filterPatch.minLogS !== undefined) descParts.push(`LogS≥${filterPatch.minLogS}`);
    if (filterPatch.maxToxPct !== undefined) descParts.push(`Tox≤${filterPatch.maxToxPct}%`);
    if (filterPatch.minMoaScore !== undefined) descParts.push(`MoA≥${filterPatch.minMoaScore}`);
    if (filterPatch.maxLipinskiViolations !== undefined) descParts.push(`Ro5≤${filterPatch.maxLipinskiViolations}v`);
    actions.push({
      type: 'apply_filter',
      criteria: filterPatch,
      label: isEn
        ? `Apply Filter (${descParts.join(', ')})`
        : `一键应用多维筛选（${descParts.join(' · ')}）`,
    });
  }

  // 3. Multi-molecule radar compare intent
  if (
    lower.includes('对比') ||
    lower.includes('compare') ||
    lower.includes('雷达') ||
    lower.includes('radar') ||
    lower.includes('top 2') ||
    lower.includes('top 3') ||
    lower.includes('前2') ||
    lower.includes('前 2') ||
    lower.includes('前3') ||
    lower.includes('前 3')
  ) {
    const wantCount = lower.includes('前2') || lower.includes('前 2') || lower.includes('top 2') ? 2 : 3;
    const compareIds = evals.slice(0, wantCount).map((e) => e.moleculeId);
    actions.push({
      type: 'open_compare',
      moleculeIds: compareIds,
      label: isEn
        ? `Open Side-by-Side Radar Compare (Top ${compareIds.length})`
        : `打开多分子横向雷达对比（Top ${compareIds.length}）`,
    });
  }

  // 4. Specific molecule mention for Docking or 2D Sketcher
  const mentionedMol = evals.find((e) => {
    const firstWord = e.name.split(/\s|\(/)[0].toLowerCase();
    return firstWord.length >= 3 && lower.includes(firstWord);
  });

  if (lower.includes('3d') || lower.includes('对接') || lower.includes('dock') || lower.includes('口袋') || lower.includes('pdb')) {
    const targetMol = mentionedMol ?? evals[0];
    actions.push({
      type: 'open_docking',
      moleculeId: targetMol?.moleculeId,
      label: isEn
        ? `Open 3D Docking (${targetMol?.name.split(' ')[0] ?? 'Lead'})`
        : `进入 3D 对接与真实骨架（${targetMol?.name.split(' ')[0] ?? '领跑分子'}）`,
    });
  }

  if (lower.includes('改构') || lower.includes('画板') || lower.includes('微调') || lower.includes('sketch') || lower.includes('优化结构')) {
    const targetMol = mentionedMol ?? evals.find((e) => e.mechanismProfile?.verdict === 'LIABILITY_VETO') ?? evals[0];
    actions.push({
      type: 'open_sketcher',
      moleculeId: targetMol?.moleculeId,
      label: isEn
        ? `Open 2D Sketcher (${targetMol?.name.split(' ')[0] ?? 'Lead'})`
        : `在 2D 分子画板中微调（${targetMol?.name.split(' ')[0] ?? '候选体'}）`,
    });
  }

  if (lower.includes('帕累托') || lower.includes('pareto') || lower.includes('mmp') || lower.includes('匹配分子对') || lower.includes('δδg') || lower.includes('ddg')) {
    actions.push({
      type: 'open_pareto',
      label: isEn ? 'Open Pareto Front & MMP ΔΔG' : '跳转帕累托前沿与 MMP ΔΔG 分析',
    });
  }

  if (lower.includes('看板') || lower.includes('dmta') || lower.includes('批注') || lower.includes('协作') || lower.includes('kanban')) {
    actions.push({
      type: 'open_dmta_kanban',
      label: isEn ? 'Open DMTA Collaboration Kanban' : '打开 DMTA 团队协作看板',
    });
  }

  if (lower.includes('清洗') || lower.includes('脱盐') || lower.includes('pains') || lower.includes('sanitiz')) {
    actions.push({
      type: 'open_sanitizer',
      label: isEn ? 'Open SMILES Library Sanitizer' : '打开批量 SMILES 清洗脱盐管线',
    });
  }

  if (lower.includes('ppt') || lower.includes('pdf') || lower.includes('汇报') || lower.includes('deck') || lower.includes('立项')) {
    actions.push({
      type: 'open_boardroom',
      label: isEn ? 'Open 5-Slide Boardroom Deck' : '打开 5 页立项汇报 PPT / PDF',
    });
  }

  // Always offer at least 2 useful follow-up actions if the prompt was open-ended
  if (actions.length === 0) {
    actions.push(
      {
        type: 'open_compare',
        moleculeIds: top3.map((e) => e.moleculeId),
        label: isEn ? 'Compare Top 3 Candidates' : '横向雷达对比 Top 3 候选体',
      },
      {
        type: 'open_pareto',
        label: isEn ? 'Inspect Pareto Frontier & MMP' : '查看帕累托前沿与 MMP 规律',
      }
    );
  }

  // Build grounded SAR summary reply
  const lead = evals[0];
  const vetoed = evals.filter((e) => e.mechanismProfile?.verdict === 'LIABILITY_VETO');
  const matchingFilterCount =
    Object.keys(filterPatch).length > 0
      ? evals.filter((e) => {
          if (filterPatch.maxMw !== undefined && e.descriptors.molecularWeight > filterPatch.maxMw) return false;
          if (filterPatch.minLogS !== undefined && e.esol.logS < filterPatch.minLogS) return false;
          if (filterPatch.maxToxPct !== undefined && e.tox21.overallRiskScore * 100 > filterPatch.maxToxPct) return false;
          if (filterPatch.minMoaScore !== undefined && (e.mechanismProfile?.moaScore ?? e.compositeScore) < filterPatch.minMoaScore) return false;
          if (filterPatch.maxLipinskiViolations !== undefined && e.descriptors.lipinski.violations > filterPatch.maxLipinskiViolations) return false;
          return true;
        }).length
      : null;

  const lines: string[] = [];
  if (isEn) {
    lines.push(
      `Analyzed **${evals.length} candidates** against **${run.target.symbol}** (PDB ${run.target.pdbId}).`
    );
    if (lead) {
      lines.push(
        `Current Lead: **${lead.name}** (MPO ${lead.compositeScore.toFixed(1)}, MoA ${(lead.mechanismProfile?.moaScore ?? lead.compositeScore).toFixed(0)}, ESOL LogS ${lead.esol.logS.toFixed(2)}, Tox21 ${(lead.tox21.overallRiskScore * 100).toFixed(1)}%).`
      );
    }
    if (matchingFilterCount !== null) {
      lines.push(`**${matchingFilterCount} / ${evals.length}** candidates satisfy your requested filter criteria.`);
    }
    if (vetoed.length > 0) {
      lines.push(
        `Mechanism Alert: **${vetoed.length}** compound(s) flagged with clinical MoA liability (${vetoed.slice(0, 2).map((v) => v.name.split(' ')[0]).join(', ')}) — recommend bioisosteric repair or 2D sketcher edits.`
      );
    }
    if (citedPmids.length > 0) {
      lines.push(`Grounded Evidence: ${citedPmids.join(', ')}.`);
    }
  } else {
    lines.push(
      `已基于当前靶点 **${run.target.symbol}**（PDB ${run.target.pdbId}）完成 **${evals.length} 个候选分子**的实时检索与药化研判：`
    );
    if (lead) {
      const gckNote = lead.mechanismProfile?.gckKinetics
        ? `，4 mM 空腹激活 ${lead.mechanismProfile.gckKinetics.foldOverWtAt4mM.toFixed(2)}×`
        : '';
      lines.push(
        `• 当前头号先导：**${lead.name}**（综合 MPO ${lead.compositeScore.toFixed(1)}，机制 MoA ${(lead.mechanismProfile?.moaScore ?? lead.compositeScore).toFixed(0)}，ESOL LogS ${lead.esol.logS.toFixed(2)}，Tox21 ${(lead.tox21.overallRiskScore * 100).toFixed(1)}%${gckNote}）。`
      );
    }
    if (matchingFilterCount !== null) {
      lines.push(`• 按您的筛选条件，共有 **${matchingFilterCount} / ${evals.length} 个分子**达标，点击下方指令按钮即可立即应用至工作台。`);
    }
    if (vetoed.length > 0) {
      lines.push(
        `• 临床机制风险提示：检测到 **${vetoed.length} 个机制否决/过激分子**（${vetoed.slice(0, 2).map((v) => v.name.split(' ')[0]).join('、')}），建议优先在 2D 分子画板替换高危基团或使用帕累托/MMP 面板分析构效权衡。`
      );
    }
    if (citedPmids.length > 0) {
      lines.push(`• 溯源文献支持：${citedPmids.join(' / ')}。`);
    }
  }

  return {
    reply: lines.join('\n'),
    actions: actions.slice(0, 4),
    citedMolecules,
    citedPmids,
    engineMode: 'deterministic',
    modelName: 'MedChem-Intent-Engine',
  };
}
