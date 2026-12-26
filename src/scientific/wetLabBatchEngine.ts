import type { CandidateEvaluation } from './types';

export interface WetLabBatchRecord {
  rowIndex: number;
  name: string;
  smiles?: string;
  matchedMoleculeId?: string;
  matchedName?: string;
  measuredLogS?: number;
  predictedLogS?: number;
  ic50Nm?: number;
  pIc50?: number;
  predictedActivityProxy?: number;
  clintUlMinMg?: number;
  hergIc50Um?: number;
}

export interface RegressionMetrics {
  n: number;
  rSquared: number;
  rmse: number;
  mae: number;
  meanBias: number; // mean(obs - pred)
  spearmanRho: number;
  slope: number;
  intercept: number;
}

export interface CalibratedCandidateRow {
  moleculeId: string;
  name: string;
  originalRank: number;
  calibratedRank: number;
  rankDelta: number;
  originalLogS: number;
  calibratedLogS: number;
  originalScore: number;
  calibratedScore: number;
  hasExperimentalData: boolean;
  measuredLogS?: number;
  measuredIc50Nm?: number;
}

export interface WetLabBatchCalibrationResult {
  records: WetLabBatchRecord[];
  matchedCount: number;
  unmatchedRows: string[];
  logSMetrics: RegressionMetrics;
  potencyMetrics: RegressionMetrics;
  calibratedCandidates: CalibratedCandidateRow[];
  summaryZh: string;
  summaryEn: string;
}

export interface StoredCalibrationProfile {
  targetId: string;
  appliedAtIso: string;
  rawCsv: string;
  logSBias: number;
  logSSlope: number;
  logSIntercept: number;
  rSquaredLogS: number;
  matchedCount: number;
}

export const WETLAB_BATCH_STORAGE_KEY = 'wangcai_wetlab_batch_calibration_v128';

function rankArray(values: number[]): number[] {
  const indexed = values.map((v, i) => ({ v, i })).sort((a, b) => a.v - b.v);
  const ranks = new Array<number>(values.length).fill(0);
  let i = 0;
  while (i < indexed.length) {
    let j = i;
    while (j + 1 < indexed.length && indexed[j + 1].v === indexed[i].v) {
      j += 1;
    }
    const avgRank = (i + j) / 2 + 1;
    for (let k = i; k <= j; k += 1) {
      ranks[indexed[k].i] = avgRank;
    }
    i = j + 1;
  }
  return ranks;
}

export function computeRegressionMetrics(
  predicted: number[],
  observed: number[]
): RegressionMetrics {
  const n = Math.min(predicted.length, observed.length);
  if (n === 0) {
    return {
      n: 0,
      rSquared: 0,
      rmse: 0,
      mae: 0,
      meanBias: 0,
      spearmanRho: 0,
      slope: 1,
      intercept: 0,
    };
  }

  let sumPred = 0;
  let sumObs = 0;
  let sumSqErr = 0;
  let sumAbsErr = 0;
  let sumBias = 0;
  for (let i = 0; i < n; i += 1) {
    const p = predicted[i];
    const o = observed[i];
    sumPred += p;
    sumObs += o;
    const diff = o - p;
    sumBias += diff;
    sumSqErr += diff * diff;
    sumAbsErr += Math.abs(diff);
  }

  const meanPred = sumPred / n;
  const meanObs = sumObs / n;
  const rmse = Math.sqrt(sumSqErr / n);
  const mae = sumAbsErr / n;
  const meanBias = sumBias / n;

  let cov = 0;
  let varPred = 0;
  let varObs = 0;
  for (let i = 0; i < n; i += 1) {
    const dp = predicted[i] - meanPred;
    const dobs = observed[i] - meanObs;
    cov += dp * dobs;
    varPred += dp * dp;
    varObs += dobs * dobs;
  }

  const slope = varPred > 1e-9 ? Math.max(0.4, Math.min(1.8, cov / varPred)) : 1;
  const intercept = meanObs - slope * meanPred;
  const pearsonR =
    varPred > 1e-9 && varObs > 1e-9 ? cov / Math.sqrt(varPred * varObs) : 0;
  const rSquared = Math.max(0, Math.min(1, pearsonR * pearsonR));

  // Spearman rank correlation
  let spearmanRho = 0;
  if (n >= 2) {
    const rp = rankArray(predicted.slice(0, n));
    const ro = rankArray(observed.slice(0, n));
    const mrp = rp.reduce((s, v) => s + v, 0) / n;
    const mro = ro.reduce((s, v) => s + v, 0) / n;
    let scov = 0;
    let svp = 0;
    let svo = 0;
    for (let i = 0; i < n; i += 1) {
      const a = rp[i] - mrp;
      const b = ro[i] - mro;
      scov += a * b;
      svp += a * a;
      svo += b * b;
    }
    spearmanRho = svp > 1e-9 && svo > 1e-9 ? scov / Math.sqrt(svp * svo) : 0;
  }

  return {
    n,
    rSquared: Number(rSquared.toFixed(3)),
    rmse: Number(rmse.toFixed(3)),
    mae: Number(mae.toFixed(3)),
    meanBias: Number(meanBias.toFixed(3)),
    spearmanRho: Number(spearmanRho.toFixed(3)),
    slope: Number(slope.toFixed(3)),
    intercept: Number(intercept.toFixed(3)),
  };
}

function normalizeNameToken(name: string): string {
  return name
    .toLowerCase()
    .replace(/\(.*?\)/g, '')
    .replace(/[^a-z0-9\u4e00-\u9fa5]/g, '')
    .trim();
}

function parseFinite(raw?: string): number | undefined {
  if (!raw) return undefined;
  const cleaned = raw.replace(/[~<>≈]/g, '').trim();
  if (!cleaned) return undefined;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : undefined;
}

/**
 * Parses CRO wet-lab assay CSV/TSV (Name, Measured_LogS, IC50_nM, CLint, hERG_uM)
 * and matches rows against the active candidate pool.
 */
export function parseAndCalibrateWetLabBatch(
  rawCsv: string,
  evaluations: CandidateEvaluation[]
): WetLabBatchCalibrationResult {
  const lines = rawCsv
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith('#'));

  if (lines.length === 0) {
    return {
      records: [],
      matchedCount: 0,
      unmatchedRows: [],
      logSMetrics: computeRegressionMetrics([], []),
      potencyMetrics: computeRegressionMetrics([], []),
      calibratedCandidates: evaluations.map((ev) => ({
        moleculeId: ev.moleculeId,
        name: ev.name,
        originalRank: ev.rank,
        calibratedRank: ev.rank,
        rankDelta: 0,
        originalLogS: ev.esol.logS,
        calibratedLogS: ev.esol.logS,
        originalScore: ev.compositeScore,
        calibratedScore: ev.compositeScore,
        hasExperimentalData: false,
      })),
      summaryZh: '请输入或加载湿实验回传 CSV 数据以启动批量校准。',
      summaryEn: 'Paste or load a CRO wet-lab assay CSV to run batch self-calibration.',
    };
  }

  const sep = lines[0].includes('\t') ? '\t' : ',';
  const firstCols = lines[0].split(sep).map((c) => c.trim().toLowerCase());
  const hasHeader = firstCols.some(
    (c) =>
      c.includes('name') ||
      c.includes('compound') ||
      c.includes('logs') ||
      c.includes('ic50') ||
      c.includes('ki')
  );

  // Detect column indices dynamically
  let colName = 0;
  let colSmiles = -1;
  let colLogS = 1;
  let colIc50 = 2;
  let colClint = 3;
  let colHerg = 4;

  if (hasHeader) {
    firstCols.forEach((h, idx) => {
      if (h.includes('name') || h.includes('compound') || h.includes('id') || h.includes('分子')) colName = idx;
      else if (h.includes('smiles')) colSmiles = idx;
      else if (h.includes('logs') || h.includes('solub')) colLogS = idx;
      else if (h.includes('ic50') || h.includes('ki') || h.includes('ec50')) colIc50 = idx;
      else if (h.includes('clint') || h.includes('clear')) colClint = idx;
      else if (h.includes('herg')) colHerg = idx;
    });
  }

  const dataLines = hasHeader ? lines.slice(1) : lines;
  const records: WetLabBatchRecord[] = [];
  const unmatchedRows: string[] = [];
  const matchedByMolId = new Map<string, WetLabBatchRecord>();

  dataLines.forEach((line, idx) => {
    const parts = line.split(sep).map((p) => p.trim());
    const rawName = (parts[colName] ?? '').slice(0, 120);
    if (!rawName) return;

    const rawSmiles = colSmiles >= 0 ? (parts[colSmiles] ?? '').trim() : undefined;
    const measuredLogS = parseFinite(parts[colLogS]);
    const ic50Nm = parseFinite(parts[colIc50]);
    const clintUlMinMg = parseFinite(parts[colClint]);
    const hergIc50Um = parseFinite(parts[colHerg]);

    const normQuery = normalizeNameToken(rawName);
    const matched = evaluations.find((ev) => {
      if (rawSmiles && ev.smiles.trim() === rawSmiles) return true;
      const normEv = normalizeNameToken(ev.name);
      return (
        normEv === normQuery ||
        (normQuery.length >= 3 && (normEv.includes(normQuery) || normQuery.includes(normEv)))
      );
    });

    const pIc50 =
      ic50Nm !== undefined && ic50Nm > 0
        ? Number((9 - Math.log10(ic50Nm)).toFixed(2))
        : undefined;

    const record: WetLabBatchRecord = {
      rowIndex: idx + 1,
      name: rawName,
      smiles: rawSmiles,
      matchedMoleculeId: matched?.moleculeId,
      matchedName: matched?.name,
      measuredLogS:
        measuredLogS !== undefined ? Math.max(-12, Math.min(2, measuredLogS)) : undefined,
      predictedLogS: matched ? Number(matched.esol.logS.toFixed(2)) : undefined,
      ic50Nm: ic50Nm !== undefined && ic50Nm > 0 ? ic50Nm : undefined,
      pIc50,
      predictedActivityProxy: matched
        ? Number((5.2 + (matched.compositeScore / 100) * 3.6).toFixed(2))
        : undefined,
      clintUlMinMg:
        clintUlMinMg !== undefined && clintUlMinMg >= 0 ? clintUlMinMg : undefined,
      hergIc50Um: hergIc50Um !== undefined && hergIc50Um > 0 ? hergIc50Um : undefined,
    };

    records.push(record);
    if (matched) {
      matchedByMolId.set(matched.moleculeId, record);
    } else {
      unmatchedRows.push(rawName);
    }
  });

  // Compute Pred vs Obs metrics for LogS and pIC50
  const predLogS: number[] = [];
  const obsLogS: number[] = [];
  const predPot: number[] = [];
  const obsPot: number[] = [];

  for (const r of records) {
    if (r.predictedLogS !== undefined && r.measuredLogS !== undefined) {
      predLogS.push(r.predictedLogS);
      obsLogS.push(r.measuredLogS);
    }
    if (r.predictedActivityProxy !== undefined && r.pIc50 !== undefined) {
      predPot.push(r.predictedActivityProxy);
      obsPot.push(r.pIc50);
    }
  }

  const logSMetrics = computeRegressionMetrics(predLogS, obsLogS);
  const potencyMetrics = computeRegressionMetrics(predPot, obsPot);

  // Apply bias & experimental override calibration across the full candidate pool
  const dampedBias = logSMetrics.n > 0 ? Math.max(-1.8, Math.min(1.8, logSMetrics.meanBias)) : 0;

  const rawCalibrated = evaluations.map((ev) => {
    const exp = matchedByMolId.get(ev.moleculeId);
    const calibratedLogS =
      exp?.measuredLogS !== undefined
        ? exp.measuredLogS
        : Number(
            Math.max(
              -10,
              Math.min(1, ev.esol.logS + dampedBias * 0.85)
            ).toFixed(2)
          );

    // Recalibrate composite score: LogS delta + experimental pIC50 + hERG / CLint reward-penalty
    let scoreShift = (calibratedLogS - ev.esol.logS) * 2.8;
    if (exp?.pIc50 !== undefined && exp.predictedActivityProxy !== undefined) {
      scoreShift += (exp.pIc50 - exp.predictedActivityProxy) * 5.2;
    }
    if (exp?.hergIc50Um !== undefined) {
      if (exp.hergIc50Um < 3) scoreShift -= 9.5;
      else if (exp.hergIc50Um >= 15) scoreShift += 2.5;
    }
    if (exp?.clintUlMinMg !== undefined) {
      if (exp.clintUlMinMg > 60) scoreShift -= 5.0;
      else if (exp.clintUlMinMg <= 20) scoreShift += 2.2;
    }

    const calibratedScore = Number(
      Math.max(1, Math.min(99.5, ev.compositeScore + scoreShift)).toFixed(1)
    );

    return {
      moleculeId: ev.moleculeId,
      name: ev.name,
      originalRank: ev.rank,
      calibratedRank: ev.rank,
      rankDelta: 0,
      originalLogS: Number(ev.esol.logS.toFixed(2)),
      calibratedLogS,
      originalScore: Number(ev.compositeScore.toFixed(1)),
      calibratedScore,
      hasExperimentalData: Boolean(exp),
      measuredLogS: exp?.measuredLogS,
      measuredIc50Nm: exp?.ic50Nm,
    };
  });

  const sorted = [...rawCalibrated].sort(
    (a, b) => b.calibratedScore - a.calibratedScore || a.originalRank - b.originalRank
  );
  sorted.forEach((row, idx) => {
    row.calibratedRank = idx + 1;
    row.rankDelta = row.originalRank - row.calibratedRank; // positive = moved up
  });

  const summaryZh =
    matchedByMolId.size > 0
      ? `已匹配 ${matchedByMolId.size} 个湿实验分子：LogS 预测相关性 R² = ${logSMetrics.rSquared.toFixed(2)}，RMSE = ${logSMetrics.rmse.toFixed(2)}，系统残差偏置 ${logSMetrics.meanBias >= 0 ? '+' : ''}${logSMetrics.meanBias.toFixed(2)} log units；已同步重校准全池 ${evaluations.length} 个候选分子。`
      : '暂未匹配到当前候选池中的分子名称，请确认 CSV 第一列与候选分子名称一致。';

  const summaryEn =
    matchedByMolId.size > 0
      ? `Matched ${matchedByMolId.size} wet-lab compounds: LogS R² = ${logSMetrics.rSquared.toFixed(2)}, RMSE = ${logSMetrics.rmse.toFixed(2)}, systematic bias ${logSMetrics.meanBias >= 0 ? '+' : ''}${logSMetrics.meanBias.toFixed(2)} log units; recalibrated all ${evaluations.length} pool candidates.`
      : 'No compound names matched the active candidate pool. Check column 1 against candidate names.';

  return {
    records,
    matchedCount: matchedByMolId.size,
    unmatchedRows,
    logSMetrics,
    potencyMetrics,
    calibratedCandidates: sorted,
    summaryZh,
    summaryEn,
  };
}

/**
 * Generates a realistic deterministic CRO wet-lab assay CSV for the current candidate pool
 * so teams can test the full Pred-vs-Obs self-calibration loop in 1 click.
 */
export function buildSampleCroAssayCsv(evaluations: CandidateEvaluation[]): string {
  const header = 'Name,Measured_LogS,IC50_nM,CLint_uL_min_mg,hERG_uM';
  const rows = evaluations.slice(0, Math.min(6, evaluations.length)).map((ev, idx) => {
    const shortName = ev.name.split('(')[0].trim();
    // Deterministic realistic lab shift (+0.28 systematic bias + small molecule-specific offset)
    const offset = idx % 2 === 0 ? 0.34 : 0.16;
    const obsLogS = Number((ev.esol.logS + offset).toFixed(2));
    // Better ranked molecules get stronger nM potency
    const ic50Nm = Math.round(Math.max(4, 14 + idx * idx * 28 + (100 - ev.compositeScore) * 1.4));
    const clint = Math.round(14 + idx * 11 + ev.descriptors.logP * 3);
    const herg = Number(Math.max(1.8, 28 - idx * 4.5 - ev.tox21.overallRiskScore * 18).toFixed(1));
    return `${shortName},${obsLogS},${ic50Nm},${clint},${herg}`;
  });
  return [header, ...rows].join('\n');
}

export function loadStoredCalibrationProfile(targetId: string): StoredCalibrationProfile | null {
  try {
    const raw = window.localStorage.getItem(WETLAB_BATCH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, StoredCalibrationProfile>;
    return parsed[targetId] ?? null;
  } catch {
    return null;
  }
}

export function saveStoredCalibrationProfile(profile: StoredCalibrationProfile): void {
  try {
    const raw = window.localStorage.getItem(WETLAB_BATCH_STORAGE_KEY);
    const existing = raw ? (JSON.parse(raw) as Record<string, StoredCalibrationProfile>) : {};
    existing[profile.targetId] = profile;
    window.localStorage.setItem(WETLAB_BATCH_STORAGE_KEY, JSON.stringify(existing));
  } catch {
    // ignore storage quota errors
  }
}

export function clearStoredCalibrationProfile(targetId: string): void {
  try {
    const raw = window.localStorage.getItem(WETLAB_BATCH_STORAGE_KEY);
    if (!raw) return;
    const existing = JSON.parse(raw) as Record<string, StoredCalibrationProfile>;
    delete existing[targetId];
    window.localStorage.setItem(WETLAB_BATCH_STORAGE_KEY, JSON.stringify(existing));
  } catch {
    // ignore storage errors
  }
}
