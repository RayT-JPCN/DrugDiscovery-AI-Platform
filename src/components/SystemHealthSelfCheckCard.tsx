import React, { useCallback, useEffect, useState } from 'react';
import { Activity, CheckCircle2, AlertTriangle, XCircle, RefreshCw, Server } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import type { SystemHealthProbeReport } from '../scientific/v134Engine';
import type { CircuitBreakerSnapshot } from '../scientific/v135Engine';

interface HealthProbeApiResponse extends SystemHealthProbeReport {
  pdbCoordsCache?: {
    size: number;
    maxEntries: number;
    hits: number;
    misses: number;
  };
  circuitBreakers?: CircuitBreakerSnapshot[];
}

export const SystemHealthSelfCheckCard: React.FC = () => {
  const { locale } = useI18n();
  const [report, setReport] = useState<HealthProbeApiResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const runProbe = useCallback(async (forceFresh: boolean) => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const url = forceFresh ? '/api/system/health-probe?fresh=1' : '/api/system/health-probe';
      const resp = await fetch(url, { headers: { Accept: 'application/json' } });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data = (await resp.json()) as HealthProbeApiResponse;
      setReport(data);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Health probe failed');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void runProbe(false);
  }, [runProbe]);

  return (
    <section
      data-testid="system-health-self-check-card"
      className="bg-white border border-slate-200 rounded-lg p-5 space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3.5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-blue-700" />
            <h2 className="text-sm font-semibold text-slate-900">
              {locale === 'en'
                ? 'Live Scientific API Connectivity & Modular Router Self-Check'
                : '外部权威科研 API 实时连通性与后端路由自检面板'}
            </h2>
            {report && (
              <span
                className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded border ${
                  report.overallStatus === 'healthy'
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-amber-50 text-amber-800 border-amber-200'
                }`}
              >
                {report.onlineCount}/{report.totalCount}{' '}
                {locale === 'en' ? 'ONLINE' : '在线'}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-600">
            {locale === 'en'
              ? 'Probes UniProt, RCSB PDB, AlphaFold DB, PubChem, ChEMBL, and ClinicalTrials.gov in parallel with automatic deterministic fallback verification.'
              : '并行实测 UniProt、RCSB PDB、AlphaFold DB、PubChem、ChEMBL 与 ClinicalTrials.gov 实时连通性与延迟；任一外部服务抖动时自动切换确定性本地引擎。'}
          </p>
        </div>

        <button
          type="button"
          data-testid="run-health-probe-btn"
          disabled={isLoading}
          onClick={() => void runProbe(true)}
          className="h-8 px-3 rounded border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-60 text-xs font-medium text-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          <span>
            {isLoading
              ? locale === 'en'
                ? 'Probing...'
                : '探测中...'
              : locale === 'en'
                ? 'Re-probe 6 APIs'
                : '重新实测 6 大科研 API'}
          </span>
        </button>
      </div>

      {errorMsg && (
        <div className="text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded px-3 py-2">
          {errorMsg}
        </div>
      )}

      {!report && isLoading && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-20 rounded-md border border-slate-200 bg-slate-50 animate-pulse"
            />
          ))}
        </div>
      )}

      {report && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {report.services.map((svc) => {
              const isOnline = svc.status === 'online';
              const isDegraded = svc.status === 'degraded';
              return (
                <div
                  key={svc.id}
                  data-testid={`health-service-card-${svc.id}`}
                  className={`rounded-md border p-3 space-y-1.5 ${
                    isOnline
                      ? 'border-emerald-200 bg-emerald-50/30'
                      : isDegraded
                        ? 'border-amber-200 bg-amber-50/40'
                        : 'border-rose-200 bg-rose-50/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {isOnline ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      ) : isDegraded ? (
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      ) : (
                        <XCircle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                      )}
                      <span className="text-xs font-semibold text-slate-900 truncate">
                        {svc.name}
                      </span>
                    </div>
                    <span className="font-mono text-[11px] font-semibold text-slate-700 shrink-0">
                      {svc.latencyMs} ms
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-[11px] font-mono text-slate-500">
                    <span className="truncate">{svc.endpoint}</span>
                    <span>{svc.httpStatus ? `HTTP ${svc.httpStatus}` : 'TIMEOUT'}</span>
                  </div>

                  <p className="text-[11px] text-slate-600 truncate" title={svc.detail}>
                    {svc.detail}
                  </p>
                </div>
              );
            })}
          </div>

          {Array.isArray(report.circuitBreakers) && report.circuitBreakers.length > 0 && (
            <div
              data-testid="circuit-breaker-strip"
              className="flex flex-wrap items-center gap-2 rounded-md border border-slate-200 bg-slate-50/70 px-3 py-2 text-[11px]"
            >
              <span className="font-semibold text-slate-700">
                {locale === 'en' ? 'Circuit Breakers:' : '上游熔断器状态：'}
              </span>
              {report.circuitBreakers.map((cb) => {
                const isClosed = cb.state === 'CLOSED';
                const isHalfOpen = cb.state === 'HALF_OPEN';
                return (
                  <span
                    key={cb.serviceId}
                    className={`font-mono px-2 py-0.5 rounded border text-[10.5px] ${
                      isClosed
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        : isHalfOpen
                          ? 'bg-amber-50 text-amber-800 border-amber-200'
                          : 'bg-rose-50 text-rose-800 border-rose-200'
                    }`}
                  >
                    {cb.serviceId}: {cb.state} (✓{cb.totalSuccesses}/✖{cb.totalFailures})
                  </span>
                );
              })}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 text-[11px] text-slate-600">
            <div className="flex flex-wrap items-center gap-1.5">
              <Server className="w-3.5 h-3.5 text-slate-400" />
              <span className="font-medium text-slate-700">
                {locale === 'en' ? 'Mounted Routers:' : '已挂载模块化路由：'}
              </span>
              {report.routers.map((r) => (
                <span
                  key={r}
                  className="font-mono px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-700"
                >
                  {r}
                </span>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-3 font-mono text-slate-500">
              {report.pdbCoordsCache && (
                <span>
                  PDB Cache: {report.pdbCoordsCache.size}/{report.pdbCoordsCache.maxEntries} (H:
                  {report.pdbCoordsCache.hits}/M:{report.pdbCoordsCache.misses})
                </span>
              )}
              <span>
                {locale === 'en' ? 'Probed:' : '最近检测：'} {report.probedAtIso.slice(11, 19)} UTC
              </span>
            </div>
          </div>
        </>
      )}
    </section>
  );
};
