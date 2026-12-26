import React, { useMemo, useState } from 'react';
import { Activity, Flame, PlusCircle, ShieldAlert } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import type { CandidateEvaluation } from '../scientific/types';
import { analyzeDmpkSomAndPkCurve } from '../scientific/v135Engine';

interface DmpkSomPkSimulatorCardProps {
  evaluation: CandidateEvaluation;
  onAddCandidate?: (name: string, smiles: string) => void;
}

export const DmpkSomPkSimulatorCard: React.FC<DmpkSomPkSimulatorCardProps> = ({
  evaluation,
  onAddCandidate,
}) => {
  const { locale } = useI18n();
  const isEn = locale === 'en';

  const [doseMg, setDoseMg] = useState<number>(100);
  const [regimen, setRegimen] = useState<'QD' | 'BID'>('QD');
  const [targetIc50Nm, setTargetIc50Nm] = useState<number>(40);
  const [addedAnalogId, setAddedAnalogId] = useState<string | null>(null);

  const report = useMemo(
    () =>
      analyzeDmpkSomAndPkCurve(evaluation.smiles, evaluation.descriptors, evaluation.tox21, {
        doseMg,
        regimen,
        targetIc50Nm,
      }),
    [evaluation.smiles, evaluation.descriptors, evaluation.tox21, doseMg, regimen, targetIc50Nm]
  );

  // SVG PK Curve coordinates
  const svgW = 540;
  const svgH = 215;
  const padL = 52;
  const padR = 16;
  const padT = 18;
  const padB = 30;
  const maxConc = Math.max(
    report.freeCmaxNm * 1.25,
    report.freeIc90Nm * 1.6,
    Math.min(report.hergSafetyCeilingNm * 1.05, report.freeCmaxNm * 2.4),
    200
  );

  const toX = (h: number) => padL + (h / 48) * (svgW - padL - padR);
  const toY = (c: number) =>
    svgH - padB - (Math.min(maxConc, Math.max(0, c)) / maxConc) * (svgH - padT - padB);

  const curvePath = report.curve
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${toX(pt.hour).toFixed(1)} ${toY(pt.freeConcNm).toFixed(1)}`)
    .join(' ');
  const areaPath = `${curvePath} L ${toX(48).toFixed(1)} ${toY(0).toFixed(1)} L ${toX(0).toFixed(1)} ${toY(0).toFixed(1)} Z`;

  const verdictBadge =
    report.pkVerdict === 'QD_OPTIMAL'
      ? {
          cls: 'bg-emerald-50 text-emerald-800 border-emerald-200',
          label: isEn ? 'QD Oral Feasible' : '支持每日一次 (QD) 口服',
        }
      : report.pkVerdict === 'BID_REQUIRED'
        ? {
            cls: 'bg-amber-50 text-amber-900 border-amber-200',
            label: isEn ? 'BID Regimen Advised' : '建议每日两次 (BID) 给药',
          }
        : {
            cls: 'bg-rose-50 text-rose-800 border-rose-200',
            label: isEn ? 'Clearance-Limited (Block SoM)' : '高清除受限（建议先阻断代谢软点）',
          };

  return (
    <section
      data-testid="dmpk-som-pk-card"
      className="bg-white border border-slate-200 rounded-xl p-5 space-y-5 shadow-xs"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Activity className="w-4 h-4 text-teal-700" />
            <h2 className="text-sm font-bold text-slate-900">
              {isEn
                ? `Preclinical DMPK Metabolic Soft Spots (SoM) & Oral PK Simulator — ${evaluation.name}`
                : `临床前 DMPK 代谢软点定位（SoM）与口服 PK 血药浓度模拟 — ${evaluation.name}`}
            </h2>
            <span
              data-testid="pk-verdict-badge"
              className={`rounded border px-2 py-0.5 text-[10.5px] font-semibold ${verdictBadge.cls}`}
            >
              {verdictBadge.label}
            </span>
          </div>
          <p className="text-xs text-slate-600">
            {isEn
              ? 'Pinpoints CYP3A4/2D6/2C9 oxidative soft spots with blocking modifications and simulates 48h unbound plasma PK vs. free IC90 efficacy & hERG safety ceiling.'
              : '定位 CYP3A4/2D6/2C9 代谢高危软点并给出氟代/环化阻断改构方案，同屏交互模拟 48 小时游离血药浓度曲线与靶点 IC90 有效窗口、hERG 安全红线。'}
          </p>
        </div>

        {/* Interactive Dosing Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label={isEn ? 'Oral Dose (mg)' : '口服剂量 (mg)'}
            data-testid="pk-dose-select"
            value={doseMg}
            onChange={(e) => setDoseMg(Number(e.target.value))}
            className="h-8 px-2 text-xs font-mono bg-white border border-slate-300 rounded-md text-slate-800"
          >
            {[25, 50, 100, 200, 400].map((d) => (
              <option key={d} value={d}>
                {d} mg
              </option>
            ))}
          </select>

          <div className="inline-flex rounded-md border border-slate-300 overflow-hidden h-8">
            <button
              type="button"
              data-testid="pk-regimen-qd"
              onClick={() => setRegimen('QD')}
              className={`px-2.5 text-xs font-mono font-semibold cursor-pointer ${
                regimen === 'QD' ? 'bg-slate-900 text-white' : 'bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              QD (24h)
            </button>
            <button
              type="button"
              data-testid="pk-regimen-bid"
              onClick={() => setRegimen('BID')}
              className={`px-2.5 text-xs font-mono font-semibold border-l border-slate-300 cursor-pointer ${
                regimen === 'BID' ? 'bg-slate-900 text-white' : 'bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              BID (12h)
            </button>
          </div>

          <div className="inline-flex items-center border border-slate-300 rounded-md bg-white overflow-hidden h-8">
            <span className="px-2 text-[11px] font-mono text-slate-500 bg-slate-50 border-r border-slate-200 h-full inline-flex items-center">
              IC50 (nM)
            </span>
            <input
              type="number"
              min={1}
              max={2000}
              data-testid="pk-ic50-input"
              value={targetIc50Nm}
              onChange={(e) => setTargetIc50Nm(Math.max(1, Number(e.target.value) || 1))}
              className="w-16 px-2 text-xs font-mono text-slate-900 focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs">
        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5">
          <div className="text-[10.5px] text-slate-500">{isEn ? 'Half-Life (t½)' : '预计半衰期 t½'}</div>
          <div className="font-mono font-bold text-slate-900 text-sm mt-0.5">
            {report.tHalfHours} h
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5">
          <div className="text-[10.5px] text-slate-500">{isEn ? 'Oral F% / fu' : '口服 F% / 游离 fu'}</div>
          <div className="font-mono font-bold text-slate-900 text-sm mt-0.5">
            {report.bioavailabilityPct}% · {report.fuPlasmaPct}%
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5">
          <div className="text-[10.5px] text-slate-500">{isEn ? 'Free Cmax (SS)' : '稳态游离 Cmax'}</div>
          <div
            data-testid="pk-free-cmax-val"
            className="font-mono font-bold text-blue-700 text-sm mt-0.5"
          >
            {report.freeCmaxNm} nM
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5">
          <div className="text-[10.5px] text-slate-500">{isEn ? 'Free Cmin (Trough)' : '稳态谷浓度 Cmin'}</div>
          <div
            data-testid="pk-free-cmin-val"
            className="font-mono font-bold text-slate-900 text-sm mt-0.5"
          >
            {report.freeCminSteadyNm} nM
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5">
          <div className="text-[10.5px] text-slate-500">{isEn ? 'Time > Free IC90' : 'IC90 有效覆盖率'}</div>
          <div
            data-testid="pk-coverage-val"
            className={`font-mono font-bold text-sm mt-0.5 ${
              report.targetCoveragePct >= 80
                ? 'text-emerald-700'
                : report.targetCoveragePct >= 50
                  ? 'text-amber-700'
                  : 'text-rose-700'
            }`}
          >
            {report.targetCoveragePct}%
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5">
          <div className="text-[10.5px] text-slate-500">{isEn ? 'hERG Safety Margin' : 'hERG 安全窗倍数'}</div>
          <div
            className={`font-mono font-bold text-sm mt-0.5 ${
              report.hergSafetyMarginFold >= 30
                ? 'text-emerald-700'
                : report.hergSafetyMarginFold >= 10
                  ? 'text-amber-700'
                  : 'text-rose-700'
            }`}
          >
            {report.hergSafetyMarginFold}×
          </div>
        </div>
      </div>

      {/* Main Split: 48h Oral PK Curve + CYP SoM Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* 1-Compartment Oral PK Curve */}
        <div className="lg:col-span-7 bg-slate-50/70 border border-slate-200 rounded-lg p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span className="font-semibold text-slate-900">
              {isEn
                ? `48h Unbound Plasma PK Profile (${doseMg} mg ${regimen})`
                : `48 小时游离血药浓度-时间曲线（${doseMg} mg ${regimen} 给药）`}
            </span>
            <span className="font-mono text-slate-500">
              CL {report.hepaticClLh} L/h · Vd {report.vdL} L · AUC₀₋₂₄ {report.auc0_24NmH} nM·h
            </span>
          </div>

          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            className="w-full h-auto bg-white border border-slate-200 rounded"
            role="img"
            aria-label={isEn ? '1-Compartment Oral PK Curve' : '一室口服 PK 游离血药浓度曲线'}
          >
            {/* Horizontal grid lines */}
            {[0, 0.25, 0.5, 0.75, 1].map((f) => {
              const yVal = maxConc * f;
              return (
                <g key={f}>
                  <line
                    x1={padL}
                    y1={toY(yVal)}
                    x2={svgW - padR}
                    y2={toY(yVal)}
                    stroke="#f1f5f9"
                    strokeWidth={1}
                  />
                  <text
                    x={padL - 6}
                    y={toY(yVal) + 3}
                    textAnchor="end"
                    fontSize="9"
                    fill="#64748b"
                    fontFamily="monospace"
                  >
                    {Math.round(yVal)}
                  </text>
                </g>
              );
            })}
            {/* Time axis ticks */}
            {[0, 6, 12, 18, 24, 30, 36, 42, 48].map((h) => (
              <text
                key={h}
                x={toX(h)}
                y={svgH - padB + 13}
                textAnchor="middle"
                fontSize="9"
                fill="#64748b"
                fontFamily="monospace"
              >
                {h}h
              </text>
            ))}

            {/* Free PK curve area & line */}
            <path d={areaPath} fill="#0ea5e9" fillOpacity={0.14} />
            <path d={curvePath} fill="none" stroke="#0369a1" strokeWidth={2.2} />

            {/* Free IC90 Efficacy Reference Line */}
            <line
              x1={padL}
              y1={toY(report.freeIc90Nm)}
              x2={svgW - padR}
              y2={toY(report.freeIc90Nm)}
              stroke="#059669"
              strokeWidth={1.5}
              strokeDasharray="5 3"
            />
            <text
              x={svgW - padR - 4}
              y={Math.max(padT + 10, toY(report.freeIc90Nm) - 4)}
              textAnchor="end"
              fontSize="9"
              fill="#047857"
              fontFamily="monospace"
              fontWeight="bold"
            >
              Free IC90 ({report.freeIc90Nm} nM)
            </text>

            {/* hERG Safety Ceiling Line (if within scale) */}
            {report.hergSafetyCeilingNm <= maxConc && (
              <>
                <line
                  x1={padL}
                  y1={toY(report.hergSafetyCeilingNm)}
                  x2={svgW - padR}
                  y2={toY(report.hergSafetyCeilingNm)}
                  stroke="#e11d48"
                  strokeWidth={1.5}
                  strokeDasharray="4 3"
                />
                <text
                  x={padL + 6}
                  y={Math.max(padT + 10, toY(report.hergSafetyCeilingNm) - 4)}
                  textAnchor="start"
                  fontSize="9"
                  fill="#be123c"
                  fontFamily="monospace"
                  fontWeight="bold"
                >
                  hERG Ceiling ({report.hergSafetyCeilingNm} nM)
                </text>
              </>
            )}

            <text
              x={12}
              y={svgH / 2}
              textAnchor="middle"
              fontSize="9"
              fill="#475569"
              transform={`rotate(-90 12 ${svgH / 2})`}
            >
              Free Conc (nM)
            </text>
          </svg>
        </div>

        {/* CYP Metabolic Soft Spots (SoM) List */}
        <div className="lg:col-span-5 space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
              <Flame className="w-3.5 h-3.5 text-amber-600" />
              <span>
                {isEn ? 'Detected CYP Soft Spots & Blocking Design' : 'CYP 代谢软点定位与阻断改构建议'}
              </span>
            </h3>
            <span className="text-[10.5px] font-mono text-slate-500">
              CLint {report.clIntUlMinMg} μL/min/mg
            </span>
          </div>

          <div className="space-y-2">
            {report.softSpots.map((spot) => (
              <div
                key={spot.id}
                data-testid={`som-card-${spot.id}`}
                className="rounded-lg border border-slate-200 bg-white p-3 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <ShieldAlert
                      className={`w-3.5 h-3.5 shrink-0 ${
                        spot.riskLevel === 'HIGH'
                          ? 'text-rose-600'
                          : spot.riskLevel === 'MEDIUM'
                            ? 'text-amber-600'
                            : 'text-emerald-600'
                      }`}
                    />
                    <span className="text-xs font-semibold text-slate-900 truncate">
                      {isEn ? spot.siteNameEn : spot.siteNameZh}
                    </span>
                  </div>
                  <span className="font-mono text-[10.5px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 shrink-0">
                    {spot.isoform} · {spot.labilityScore}
                  </span>
                </div>

                <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      spot.riskLevel === 'HIGH'
                        ? 'bg-rose-500'
                        : spot.riskLevel === 'MEDIUM'
                          ? 'bg-amber-500'
                          : 'bg-emerald-500'
                    }`}
                    style={{ width: `${spot.labilityScore}%` }}
                  />
                </div>

                <p className="text-[11px] text-slate-600 leading-relaxed">
                  {isEn ? spot.blockingStrategyEn : spot.blockingStrategyZh}
                </p>

                {onAddCandidate && (
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[10.5px] font-mono text-emerald-700 font-semibold">
                      +{spot.expectedHalfLifeGainPct}% t½
                    </span>
                    <button
                      type="button"
                      data-testid={`som-apply-analog-${spot.id}`}
                      onClick={() => {
                        const base = evaluation.name.split('(')[0].trim().slice(0, 16);
                        onAddCandidate(`${base}-SoM-Block`, spot.blockedSmiles);
                        setAddedAnalogId(spot.id);
                      }}
                      className="inline-flex items-center gap-1 rounded border border-teal-200 bg-teal-50 hover:bg-teal-100 px-2 py-0.5 text-[10.5px] font-semibold text-teal-900 cursor-pointer"
                    >
                      <PlusCircle className="w-3 h-3" />
                      <span>
                        {addedAnalogId === spot.id
                          ? isEn
                            ? 'Added to Pool'
                            : '已回流候选池'
                          : isEn
                            ? 'Add Blocked Analog'
                            : '阻断改构体加入工作台'}
                      </span>
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
