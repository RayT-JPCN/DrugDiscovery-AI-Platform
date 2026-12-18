import React, { useMemo, useRef, useState } from 'react';
import { FileUp, Sparkles, Upload } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { ADVANCED_TRANSLATIONS } from '../i18n/advancedTranslations';
import {
  MAX_WORKSPACE_CANDIDATES,
  parseBatchSmilesInput,
  SAMPLE_BATCH_CSV,
} from '../scientific/batchImport';
import {
  formatVhtsLibraryAsSmilesText,
  generateCuratedVhtsLibrary,
} from '../scientific/v117Engine';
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
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const preview = useMemo(() => {
    if (!rawText.trim()) return null;
    return parseBatchSmilesInput(
      rawText,
      existingCandidates.map((c) => c.smiles),
      MAX_WORKSPACE_CANDIDATES
    );
  }, [rawText, existingCandidates]);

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

  const handleConfirmImport = () => {
    if (!preview || preview.validItems.length === 0) return;
    onImportCandidates(preview.validItems);
    setRawText('');
    setFileName(null);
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
          accept=".csv,.tsv,.smi,.smiles,.txt"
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
          <span>{bi.uploadFileBtn}</span>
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
          <span className="text-[11px] font-mono text-slate-500 truncate max-w-[160px]">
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

      {!preview ? (
        <p className="text-[11px] text-slate-500">{bi.emptyNotice}</p>
      ) : (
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
            disabled={preview.validItems.length === 0}
            className="w-full h-9 px-3 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:bg-slate-300 rounded-md transition-colors cursor-pointer"
          >
            {bi.importBtnPrefix ? `${bi.importBtnPrefix} ` : ''}
            {preview.validItems.length} {bi.importBtnSuffix}
          </button>
        </div>
      )}
    </div>
  );
};
