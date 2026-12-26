import React, { useEffect, useRef, useState } from 'react';
import { FileUp, Loader2, Sparkles, Upload, XCircle } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { ADVANCED_TRANSLATIONS } from '../i18n/advancedTranslations';
import {
  MAX_WORKSPACE_CANDIDATES,
  SAMPLE_BATCH_CSV,
  type BatchImportResult,
} from '../scientific/batchImport';
import {
  formatVhtsLibraryAsSmilesText,
  generateCuratedVhtsLibrary,
} from '../scientific/v117Engine';
import {
  processBatchSmilesChunked,
  type ChunkedBatchProgress,
} from '../scientific/v133Engine';
import {
  buildSampleBenchmarksSdf,
  parseSdfOrMolV2000,
} from '../scientific/sdfInteropEngine';
import {
  mergeStoredWetLabTags,
  type WetLabAssayRecord,
} from '../scientific/v135Engine';
import type { CandidateInputItem } from '../scientific/types';

interface BatchImportPanelProps {
  existingCandidates: CandidateInputItem[];
  onImportCandidates: (items: CandidateInputItem[]) => void;
}

export const BatchImportPanel: React.FC<BatchImportPanelProps> = ({
  existingCandidates,
  onImportCandidates,
}) => {
  const { locale } = useI18n();
  const bi = ADVANCED_TRANSLATIONS[locale].batchImport;

  const [isOpen, setIsOpen] = useState(false);
  const [rawText, setRawText] = useState('');
  const [fileName, setFileName] = useState<string | null>(null);
  const [preview, setPreview] = useState<
    | (BatchImportResult & {
        elapsedMs?: number;
        sdfWetLabCount?: number;
        sdfWetLabRecords?: WetLabAssayRecord[];
        format?: 'smiles' | 'sdf-v2000';
      })
    | null
  >(null);
  const [chunkProgress, setChunkProgress] = useState<ChunkedBatchProgress | null>(null);
  const [isParsing, setIsParsing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!rawText.trim()) {
      abortRef.current?.abort();
      setPreview(null);
      setChunkProgress(null);
      setIsParsing(false);
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setIsParsing(true);

    const existingSmiles = existingCandidates.map((c) => c.smiles);

    // v1.34.0: Auto-detect MDL V2000 .sdf / .mol format
    if (/^\s*\d+\s+\d+.*V2000/im.test(rawText) || /\$\$\$\$/.test(rawText)) {
      const t0 = performance.now();
      const sdfRes = parseSdfOrMolV2000(rawText, existingSmiles, MAX_WORKSPACE_CANDIDATES);
      const elapsedMs = Math.max(1, Math.round(performance.now() - t0));
      const nowIso = new Date().toISOString();
      const sdfWetLabRecords: WetLabAssayRecord[] = sdfRes.records
        .filter((r) => typeof r.measuredIc50Nm === 'number' || typeof r.measuredLogS === 'number')
        .map((r) => ({
          moleculeName: r.name,
          smiles: r.smiles,
          measuredIc50Nm: r.measuredIc50Nm,
          measuredLogS: r.measuredLogS,
          source: 'sdf' as const,
          updatedAtIso: nowIso,
        }));
      setPreview({
        validItems: sdfRes.validItems,
        invalidRows: sdfRes.invalidRecords.map((r) => ({
          lineNumber: r.index,
          rawLine: r.name,
          reason: r.reason,
        })),
        duplicateRows: Array.from({ length: sdfRes.duplicateCount }, (_, i) => ({
          lineNumber: i + 1,
          name: 'Duplicate SDF',
          smiles: '',
        })),
        truncatedCount: 0,
        elapsedMs,
        sdfWetLabCount: sdfRes.detectedWetLabCount,
        sdfWetLabRecords,
        format: 'sdf-v2000',
      });
      setChunkProgress(null);
      setIsParsing(false);
      return () => {
        controller.abort();
      };
    }

    void processBatchSmilesChunked(rawText, existingSmiles, MAX_WORKSPACE_CANDIDATES, {
      chunkSize: 24,
      signal: controller.signal,
      onProgress: (prog) => {
        if (!controller.signal.aborted) {
          setChunkProgress(prog);
        }
      },
    }).then((res) => {
      if (controller.signal.aborted) return;
      setPreview({ ...res, format: 'smiles' });
      setIsParsing(false);
    });

    return () => {
      controller.abort();
    };
  }, [rawText, existingCandidates]);

  const handleCancelParsing = () => {
    abortRef.current?.abort();
    setIsParsing(false);
    setRawText('');
    setFileName(null);
    setPreview(null);
    setChunkProgress(null);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      setRawText(content.slice(0, 400000));
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleLoadSample = () => {
    setFileName('sample_candidates.csv');
    setRawText(SAMPLE_BATCH_CSV);
  };

  const handleLoadSample320 = () => {
    const lib = generateCuratedVhtsLibrary(360);
    setFileName('curated_360_candidates.csv');
    setRawText(`SMILES,Name\n${formatVhtsLibraryAsSmilesText(lib)}`);
  };

  const handleLoadSampleSdf = () => {
    setFileName('benchmark_wetlab_library.sdf');
    setRawText(buildSampleBenchmarksSdf());
  };

  const handleConfirmImport = () => {
    if (!preview || preview.validItems.length === 0) return;
    if (preview.sdfWetLabRecords && preview.sdfWetLabRecords.length > 0) {
      mergeStoredWetLabTags(preview.sdfWetLabRecords);
    }
    onImportCandidates(preview.validItems);
    setRawText('');
    setFileName(null);
    setPreview(null);
    setChunkProgress(null);
    setIsOpen(false);
  };

  if (!isOpen) {
    return (
      <button
        type="button"
        data-testid="open-batch-import-btn"
        onClick={() => setIsOpen(true)}
        className="w-full h-9 inline-flex items-center justify-center gap-1.5 text-xs font-medium text-blue-700 bg-blue-50/70 hover:bg-blue-50 border border-blue-200 rounded-md transition-colors cursor-pointer"
      >
        <Upload className="w-3.5 h-3.5" />
        <span>{bi.openBtn}</span>
      </button>
    );
  }

  return (
    <div
      data-testid="batch-import-panel"
      className="border border-blue-200 bg-slate-50/80 rounded-md p-3.5 space-y-3"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-xs font-semibold text-slate-900">{bi.title}</h3>
          <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">{bi.subtitle}</p>
        </div>
        <button
          type="button"
          onClick={() => setIsOpen(false)}
          className="text-[11px] font-medium text-slate-500 hover:text-slate-800 whitespace-nowrap cursor-pointer"
        >
          {bi.closeBtn}
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,.tsv,.smi,.smiles,.txt,.sdf,.mol"
          onChange={handleFileChange}
          className="hidden"
          aria-label={bi.uploadFileBtn}
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="h-8 px-2.5 inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded cursor-pointer"
        >
          <FileUp className="w-3.5 h-3.5 text-slate-500" />
          <span>{locale === 'en' ? 'Upload .csv / .sdf / .mol' : '上传 .csv / .sdf / .mol'}</span>
        </button>
        <button
          type="button"
          data-testid="load-sample-csv-btn"
          onClick={handleLoadSample}
          className="h-8 px-2.5 inline-flex items-center gap-1.5 text-[11px] font-medium text-blue-700 bg-white hover:bg-blue-50 border border-blue-200 rounded cursor-pointer"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>{bi.loadSampleBtn}</span>
        </button>
        <button
          type="button"
          data-testid="load-sample-sdf-btn"
          onClick={handleLoadSampleSdf}
          className="h-8 px-2.5 inline-flex items-center gap-1.5 text-[11px] font-medium text-indigo-800 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded cursor-pointer"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>
            {locale === 'en' ? 'Load Sample .sdf (5 + IC50)' : '载入示例 .sdf 库 (5分子含IC50)'}
          </span>
        </button>
        <button
          type="button"
          data-testid="load-sample-320-btn"
          onClick={handleLoadSample320}
          className="h-8 px-2.5 inline-flex items-center gap-1.5 text-[11px] font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded cursor-pointer"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>
            {locale === 'ja'
              ? '360件サンプル読込'
              : locale === 'en'
                ? 'Load 360 SMILES'
                : '载入 360 条分子库'}
          </span>
        </button>
        {fileName && (
          <span className="text-[11px] font-mono text-slate-500 truncate max-w-[180px]">
            {fileName}
          </span>
        )}
      </div>

      <textarea
        data-testid="batch-import-textarea"
        rows={4}
        value={rawText}
        onChange={(e) => setRawText(e.target.value)}
        placeholder={bi.textareaPlaceholder}
        className="w-full p-2.5 text-[11px] font-mono bg-white border border-slate-300 rounded-md focus:outline-none focus:border-blue-600 resize-y"
      />

      {/* v1.33.0: Non-blocking chunked scheduler progress strip */}
      {isParsing && chunkProgress && (
        <div
          data-testid="batch-chunk-progress"
          className="rounded-lg border border-blue-200 bg-blue-50/70 p-2.5 space-y-1.5"
        >
          <div className="flex items-center justify-between text-[11px] text-blue-900">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-700" />
              {locale === 'en'
                ? `Non-blocking validation: ${chunkProgress.processed} / ${chunkProgress.total} (${chunkProgress.pct}%)`
                : `分片异步非阻塞校验中：${chunkProgress.processed} / ${chunkProgress.total} 条（${chunkProgress.pct}%）`}
            </span>
            <button
              type="button"
              onClick={handleCancelParsing}
              className="inline-flex items-center gap-1 text-rose-700 hover:underline font-semibold cursor-pointer"
            >
              <XCircle className="w-3 h-3" />
              {locale === 'en' ? 'Cancel' : '取消'}
            </button>
          </div>
          <div className="h-1.5 w-full rounded-full bg-blue-100 overflow-hidden">
            <div
              className="h-full bg-blue-600 transition-all duration-75"
              style={{ width: `${chunkProgress.pct}%` }}
            />
          </div>
        </div>
      )}

      {!preview && !isParsing ? (
        <p className="text-[11px] text-slate-500">{bi.emptyNotice}</p>
      ) : preview ? (
        <div className="space-y-2.5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
            <div className="bg-white border border-slate-200 rounded px-2.5 py-1.5">
              <div className="text-slate-400">{bi.validLabel}</div>
              <div className="font-mono font-semibold text-emerald-700 tabular-nums">
                {preview.validItems.length}
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded px-2.5 py-1.5">
              <div className="text-slate-400">{bi.invalidLabel}</div>
              <div className="font-mono font-semibold text-rose-700 tabular-nums">
                {preview.invalidRows.length}
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded px-2.5 py-1.5">
              <div className="text-slate-400">{bi.duplicateLabel}</div>
              <div className="font-mono font-semibold text-amber-700 tabular-nums">
                {preview.duplicateRows.length}
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded px-2.5 py-1.5">
              <div className="text-slate-400">{bi.truncatedLabel}</div>
              <div className="font-mono font-semibold text-slate-700 tabular-nums">
                {preview.truncatedCount}
              </div>
            </div>
          </div>

          {typeof preview.elapsedMs === 'number' && (
            <div
              data-testid="batch-parse-summary"
              className="flex flex-wrap items-center gap-2 text-[10.5px] font-mono text-slate-500"
            >
              {preview.format === 'sdf-v2000' ? (
                <span className="inline-flex items-center gap-1 rounded bg-indigo-50 border border-indigo-200 px-2 py-0.5 text-indigo-800 font-semibold">
                  {locale === 'en'
                    ? `MDL V2000 SDF parsed in ${preview.elapsedMs} ms · ${preview.sdfWetLabCount ?? 0} wet-lab IC50/LogS tags detected`
                    : `MDL V2000 SDF 解析完成（${preview.elapsedMs} ms）· 自动识别 ${preview.sdfWetLabCount ?? 0} 条湿实验 IC50/LogS 标签`}
                </span>
              ) : (
                <span>
                  {locale === 'en'
                    ? `Chunked async parse completed in ${preview.elapsedMs} ms (UI non-blocking).`
                    : `分片非阻塞解析完成（耗时 ${preview.elapsedMs} ms，主线程零冻结）。`}
                </span>
              )}
            </div>
          )}

          {preview.invalidRows.length > 0 && (
            <div className="max-h-24 overflow-y-auto bg-rose-50 border border-rose-200 rounded p-2 space-y-1 text-[11px] text-rose-700">
              {preview.invalidRows.slice(0, 5).map((row) => (
                <div key={row.lineNumber} className="truncate">
                  ✖ {bi.linePrefix} {row.lineNumber}: {row.reason}
                </div>
              ))}
            </div>
          )}

          <button
            type="button"
            data-testid="confirm-batch-import-btn"
            onClick={handleConfirmImport}
            disabled={isParsing || preview.validItems.length === 0}
            className="w-full h-9 px-3 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:bg-slate-300 rounded-md transition-colors cursor-pointer"
          >
            {bi.importBtnPrefix ? `${bi.importBtnPrefix} ` : ''}
            {preview.validItems.length} {bi.importBtnSuffix}
          </button>
        </div>
      ) : null}
    </div>
  );
};
