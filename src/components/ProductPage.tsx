import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Clock,
  Download,
  History,
  Layers,
  Microscope,
  Search,
  Sparkles,
  Tag,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { useI18n } from '../i18n/I18nContext';
import {
  APP_VERSION,
  buildFullChangelogMarkdown,
  VERSION_UP_NOTES,
  type ChangeKind,
  type ReleaseCategory,
} from '../data/versionNotes';
import { PROTEIN_TARGETS, SCIENTIFIC_RAG_CORPUS } from '../scientific/datasets';
import type { NavigationTab } from '../scientific/types';
import type { Locale } from '../i18n/types';

interface ProductPageProps {
  onNavigateTab: (tab: NavigationTab) => void;
}

const PRODUCT_COPY: Record<
  Locale,
  {
    kicker: string;
    title: string;
    subtitle: string;
    exportBtn: string;
    openWorkspaceBtn: string;
    kpiVersion: string;
    kpiReleases: string;
    kpiTargets: string;
    kpiEvidence: string;
    releasesUnit: string;
    targetsUnit: string;
    evidenceUnit: string;
    pillarsTitle: string;
    pillars: {
      title: string;
      desc: string;
      tab: NavigationTab;
      action: string;
    }[];
    timelineTitle: string;
    timelineSubtitle: string;
    searchPlaceholder: string;
    filterAll: string;
    filterScience: string;
    filterTargets: string;
    filterPlatform: string;
    filterUi: string;
    showingPrefix: string;
    showingSuffix: string;
    emptySearch: string;
    modulesLabel: string;
    kindLabels: Record<ChangeKind, string>;
  }
> = {
  zh: {
    kicker: '产品档案 · 版本演进时间线 · 旺财工作室 DrugDiscovery AI Platform',
    title: '产品全景与版本更新日志 (Product & Release Timeline)',
    subtitle:
      '系统记录 DrugDiscovery AI Platform 从 v1.0.0 至当前版本的每一次功能迭代、版本号、发布时间线、受影响模块与验证状态。',
    exportBtn: '导出完整 CHANGELOG (MD)',
    openWorkspaceBtn: '返回研究工作台',
    kpiVersion: '当前发行版本',
    kpiReleases: '累计迭代版本',
    kpiTargets: '已集成验证靶点',
    kpiEvidence: 'PubMed / ChEMBL 证据块',
    releasesUnit: '个版本',
    targetsUnit: '个蛋白靶点',
    evidenceUnit: '篇关联文献',
    pillarsTitle: '核心产品模块矩阵',
    pillars: [
      {
        title: '多 Agent 靶点科研编排',
        desc: '支持 T2DM (GCK / PPARG / GLP1R) 与肿瘤等 7 大靶点，内置批量 CSV/SMILES 校验与 DAG 追踪。',
        tab: 'workspace',
        action: '进入研究工作台',
      },
      {
        title: 'ML 预测 · 帕累托前沿 · SAR',
        desc: '整合 ESOL 溶解度、Tox21 毒性警示、BOILED-Egg、多目标帕累托最优与 Morgan Tanimoto 聚类。',
        tab: 'predictions',
        action: '打开性质预测',
      },
      {
        title: '3D 对接 · AlphaFold pLDDT/PAE',
        desc: 'Three.js WebGL 蛋白结合口袋与配体构象仿真，内置 AlphaFold DB v4 pLDDT 置信度着色与 PAE 热力图。',
        tab: 'docking',
        action: '进入 3D 对接',
      },
      {
        title: '云端历史对比与可溯源 AI 报告',
        desc: 'Cloud Firestore 私有同步、跨靶点并排指标对比、Gemini 科研报告撰写与多轮 Scientific Agent 问答。',
        tab: 'history',
        action: '查看历史对比',
      },
    ],
    timelineTitle: '版本迭代时间线 (Version Up Timeline)',
    timelineSubtitle: '按发布时间倒序展示每一次版本变更内容、语义化版本号、模块标签与验证记录',
    searchPlaceholder: '搜索版本号、模块或变更关键词（如 v1.3、AlphaFold、GCK、Pareto）...',
    filterAll: '全部版本',
    filterScience: '算法与科研',
    filterTargets: '疾病靶点',
    filterPlatform: '平台与云架构',
    filterUi: '产品与界面',
    showingPrefix: '共显示',
    showingSuffix: '个发布版本',
    emptySearch: '没有匹配当前筛选条件的版本记录，请尝试清空搜索词或切换分类。',
    modulesLabel: '变更模块',
    kindLabels: {
      added: '新增',
      enhanced: '优化',
      validated: '已验证',
    },
  },
  ja: {
    kicker: 'プロダクト概要 · リリース年表 · 旺財スタジオ DrugDiscovery AI Platform',
    title: 'プロダクト全体像・バージョン更新履歴 (Release Timeline)',
    subtitle:
      'DrugDiscovery AI Platform の v1.0.0 から最新リリースまでの全アップデート内容・バージョン番号・タイムライン・対象モジュールを体系的に記録しています。',
    exportBtn: '完全版 CHANGELOG を出力 (MD)',
    openWorkspaceBtn: '研究ワークベンチへ',
    kpiVersion: '現行リリース',
    kpiReleases: '累計バージョン数',
    kpiTargets: '統合済み標的タンパク質',
    kpiEvidence: 'PubMed / ChEMBL 文献',
    releasesUnit: 'リリース',
    targetsUnit: '標的',
    evidenceUnit: '件',
    pillarsTitle: '主要プロダクトモジュール',
    pillars: [
      {
        title: 'マルチ Agent 創薬ワークベンチ',
        desc: 'T2DM（GCK / PPARG / GLP1R）を含む 7 標的、CSV/SMILES 一括読込、DAG 実行トレースを統合。',
        tab: 'workspace',
        action: 'ワークベンチを開く',
      },
      {
        title: '物性予測 · パレート最適 · SAR',
        desc: 'ESOL 溶解度・Tox21 毒性・ADMET に加え、多目的パレート最適散布図と Tanimoto 骨格クラスタを搭載。',
        tab: 'predictions',
        action: '物性予測を見る',
      },
      {
        title: '3D ドッキング · AlphaFold pLDDT/PAE',
        desc: 'Three.js WebGL 結合ポケット可視化、AlphaFold DB v4 信頼度着色、16×16 PAE ヒートマップを実装。',
        tab: 'docking',
        action: '3D ドッキングを開く',
      },
      {
        title: '履歴比較 · 根拠付き AI レポート',
        desc: 'Cloud Firestore 同期、異標的並列比較、Gemini 科研レポート生成と Scientific Agent 対話に対応。',
        tab: 'history',
        action: '履歴比較へ',
      },
    ],
    timelineTitle: 'バージョンアップ・タイムライン (Version Up Timeline)',
    timelineSubtitle: '各リリースのバージョン番号・日時・変更内容・検証ログを新しい順に表示します',
    searchPlaceholder: 'バージョン番号やキーワードで検索（例: v1.3, AlphaFold, GCK, Pareto）...',
    filterAll: 'すべて',
    filterScience: '科学・可視化',
    filterTargets: '標的データ',
    filterPlatform: '基盤・クラウド',
    filterUi: 'プロダクト・UI',
    showingPrefix: '表示中:',
    showingSuffix: '件のリリース',
    emptySearch: '条件に一致するリリース履歴が見つかりません。検索語やフィルタを変更してください。',
    modulesLabel: '対象モジュール',
    kindLabels: {
      added: '追加',
      enhanced: '改善',
      validated: '検証済',
    },
  },
  en: {
    kicker: 'Product Overview · Release Timeline · Wangcai Studio DrugDiscovery AI Platform',
    title: 'Product Architecture & Version Release Timeline',
    subtitle:
      'Complete chronological record of every release, semantic version number, timestamp, impacted module, and verification milestone from v1.0.0 to the latest build.',
    exportBtn: 'Export Full CHANGELOG (MD)',
    openWorkspaceBtn: 'Open Research Workspace',
    kpiVersion: 'Current Version',
    kpiReleases: 'Total Releases',
    kpiTargets: 'Validated Targets',
    kpiEvidence: 'PubMed / ChEMBL Corpus',
    releasesUnit: 'releases',
    targetsUnit: 'targets',
    evidenceUnit: 'documents',
    pillarsTitle: 'Core Product Capabilities',
    pillars: [
      {
        title: 'Multi-Agent Research Workspace',
        desc: '7 validated targets including hereditary T2DM (GCK, PPARG, GLP1R), batch CSV/SMILES validation, and DAG traces.',
        tab: 'workspace',
        action: 'Open Workspace',
      },
      {
        title: 'ML Predictions · Pareto · Tanimoto SAR',
        desc: 'ESOL solubility, Tox21 alerts, ADMET radar, multi-objective Pareto Front, and Morgan Tanimoto clustering.',
        tab: 'predictions',
        action: 'Open Predictions',
      },
      {
        title: '3D Docking · AlphaFold pLDDT & PAE',
        desc: 'Three.js WebGL binding pocket studio with AlphaFold DB v4 pLDDT confidence coloring and 16×16 PAE matrix.',
        tab: 'docking',
        action: 'Open 3D Docking',
      },
      {
        title: 'Cloud History Diff & Grounded AI Agent',
        desc: 'Owner-scoped Firestore sync, live-vs-saved cross-target comparison, Gemini reports, and Scientific Agent chat.',
        tab: 'history',
        action: 'Open History Diff',
      },
    ],
    timelineTitle: 'Version Up Timeline (Chronological Changelog)',
    timelineSubtitle: 'Reverse-chronological record of every version number, release timestamp, and itemized change',
    searchPlaceholder: 'Search by version, module, or feature (e.g., v1.3, AlphaFold, GCK, Pareto)...',
    filterAll: 'All Releases',
    filterScience: 'Science & Viz',
    filterTargets: 'Targets & Data',
    filterPlatform: 'Platform & Cloud',
    filterUi: 'Product & UI',
    showingPrefix: 'Showing',
    showingSuffix: 'releases',
    emptySearch: 'No releases match the current filter or search query.',
    modulesLabel: 'Modules',
    kindLabels: {
      added: 'Added',
      enhanced: 'Enhanced',
      validated: 'Validated',
    },
  },
};

const KIND_STYLES: Record<ChangeKind, string> = {
  added: 'bg-blue-50 text-blue-700 border-blue-200',
  enhanced: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  validated: 'bg-emerald-50 text-emerald-700 border-emerald-200',
};

const PILLAR_ICONS = [Microscope, Sparkles, Layers, History];

export const ProductPage: React.FC<ProductPageProps> = ({ onNavigateTab }) => {
  const { locale, t } = useI18n();
  const copy = PRODUCT_COPY[locale];

  const [categoryFilter, setCategoryFilter] = useState<'all' | ReleaseCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return VERSION_UP_NOTES.filter((note) => {
      if (categoryFilter !== 'all' && note.category !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        note.version,
        note.date,
        note.timestamp,
        note.tag[locale],
        note.summary[locale],
        ...note.modules,
        ...note.changes.map((c) => `${c.module} ${c.text[locale]}`),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [categoryFilter, searchQuery, locale]);

  const handleExportChangelog = () => {
    const md = buildFullChangelogMarkdown(locale);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `DrugDiscovery_AI_Platform_CHANGELOG_${APP_VERSION}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div data-testid="product-page" className="space-y-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div className="space-y-2 max-w-3xl">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <BrandLogo size={20} className="shrink-0" />
            <span>{copy.kicker}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            {copy.title}
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">{copy.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            data-testid="export-changelog-btn"
            onClick={handleExportChangelog}
            className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-md inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{copy.exportBtn}</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('workspace')}
            className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-md inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <span>{copy.openWorkspaceBtn}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Product Milestone KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-[11px] text-slate-500">{copy.kpiVersion}</div>
          <div className="text-2xl font-mono font-bold tabular-nums text-blue-700 mt-1">
            {APP_VERSION}
          </div>
          <div className="text-[11px] font-mono text-slate-400 mt-1">
            {VERSION_UP_NOTES[0].timestamp}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-[11px] text-slate-500">{copy.kpiReleases}</div>
          <div className="text-2xl font-mono font-bold tabular-nums text-slate-900 mt-1">
            {VERSION_UP_NOTES.length}{' '}
            <span className="text-xs font-sans font-normal text-slate-500">
              {copy.releasesUnit}
            </span>
          </div>
          <div className="text-[11px] font-mono text-slate-400 mt-1">
            v1.0.0 → {APP_VERSION}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-[11px] text-slate-500">{copy.kpiTargets}</div>
          <div className="text-2xl font-mono font-bold tabular-nums text-slate-900 mt-1">
            {PROTEIN_TARGETS.length}{' '}
            <span className="text-xs font-sans font-normal text-slate-500">
              {copy.targetsUnit}
            </span>
          </div>
          <div className="text-[11px] font-mono text-slate-400 mt-1">
            GCK · PPARG · GLP1R · EGFR…
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-[11px] text-slate-500">{copy.kpiEvidence}</div>
          <div className="text-2xl font-mono font-bold tabular-nums text-slate-900 mt-1">
            {SCIENTIFIC_RAG_CORPUS.length}{' '}
            <span className="text-xs font-sans font-normal text-slate-500">
              {copy.evidenceUnit}
            </span>
          </div>
          <div className="text-[11px] font-mono text-slate-400 mt-1">
            {t.brandName} · zh / ja / en
          </div>
        </div>
      </section>

      {/* Core Product Capability Pillars */}
      <section aria-label={copy.pillarsTitle} className="space-y-3">
        <h2 className="text-sm font-semibold text-slate-900">{copy.pillarsTitle}</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {copy.pillars.map((pillar, idx) => {
            const Icon = PILLAR_ICONS[idx % PILLAR_ICONS.length];
            return (
              <div
                key={pillar.title}
                className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  <div className="w-8 h-8 rounded-md bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-700">
                    <Icon className="w-4 h-4" />
                  </div>
                  <h3 className="text-sm font-semibold text-slate-900">{pillar.title}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{pillar.desc}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateTab(pillar.tab)}
                  className="text-xs font-medium text-blue-700 hover:text-blue-800 inline-flex items-center gap-1 self-start cursor-pointer"
                >
                  <span>{pillar.action}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Interactive Chronological Version Timeline */}
      <section
        aria-label={copy.timelineTitle}
        data-testid="product-version-timeline"
        className="bg-white border border-slate-200 rounded-lg p-6 space-y-6"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div className="flex items-start gap-2.5">
            <Tag className="w-4 h-4 text-blue-700 mt-0.5 shrink-0" />
            <div>
              <h2 className="text-base font-semibold text-slate-900">{copy.timelineTitle}</h2>
              <p className="text-xs text-slate-500 mt-0.5">{copy.timelineSubtitle}</p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                data-testid="timeline-search-input"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={copy.searchPlaceholder}
                className="h-8 pl-8 pr-3 w-full sm:w-64 text-xs bg-slate-50 border border-slate-300 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-blue-600"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-md">
              {(
                [
                  ['all', copy.filterAll],
                  ['science', copy.filterScience],
                  ['targets', copy.filterTargets],
                  ['platform', copy.filterPlatform],
                  ['ui', copy.filterUi],
                ] as ['all' | ReleaseCategory, string][]
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  data-testid={`timeline-filter-${key}`}
                  onClick={() => setCategoryFilter(key)}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                    categoryFilter === key
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="text-xs text-slate-500 font-mono">
          {copy.showingPrefix} <strong className="text-slate-900">{filteredNotes.length}</strong> /{' '}
          {VERSION_UP_NOTES.length} {copy.showingSuffix}
        </div>

        {filteredNotes.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-md">
            {copy.emptySearch}
          </div>
        ) : (
          <div className="relative pl-6 sm:pl-8 space-y-8 before:content-[''] before:absolute before:left-[9px] sm:before:left-[13px] before:top-2 before:bottom-2 before:w-px before:bg-slate-200">
            {filteredNotes.map((note) => {
              const isLatest = note.version === APP_VERSION;
              return (
                <article
                  key={note.version}
                  data-testid={`release-card-${note.version}`}
                  className="relative"
                >
                  {/* Timeline Node Dot */}
                  <span
                    aria-hidden="true"
                    className={`absolute -left-6 sm:-left-8 top-1.5 w-5 h-5 rounded-full flex items-center justify-center border-2 bg-white ${
                      isLatest ? 'border-blue-600' : 'border-slate-300'
                    }`}
                  >
                    <span
                      className={`w-2 h-2 rounded-full ${
                        isLatest ? 'bg-blue-600' : 'bg-slate-400'
                      }`}
                    />
                  </span>

                  <div
                    className={`border rounded-lg p-5 space-y-4 ${
                      isLatest
                        ? 'border-blue-200 bg-blue-50/20'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    {/* Version Header */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span
                          className={`font-mono text-base font-bold ${
                            isLatest ? 'text-blue-700' : 'text-slate-900'
                          }`}
                        >
                          {note.version}
                        </span>
                        <span className="text-[11px] font-mono font-medium px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-700">
                          {note.releaseType}
                        </span>
                        <span className="text-xs font-medium text-slate-700">
                          {note.tag[locale]}
                        </span>
                      </div>

                      <div className="inline-flex items-center gap-1.5 text-xs font-mono text-slate-500 shrink-0">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        <span>{note.timestamp}</span>
                      </div>
                    </div>

                    {/* Release Summary */}
                    <p className="text-xs sm:text-sm font-medium text-slate-800 leading-relaxed">
                      {note.summary[locale]}
                    </p>

                    {/* Structured Change Entries */}
                    <div className="space-y-2.5">
                      {note.changes.map((ch, idx) => (
                        <div
                          key={`${note.version}-${idx}`}
                          className="flex items-start gap-2.5 text-xs leading-relaxed"
                        >
                          <span
                            className={`px-1.5 py-0.5 text-[10px] font-semibold border rounded shrink-0 mt-0.5 ${KIND_STYLES[ch.kind]}`}
                          >
                            {copy.kindLabels[ch.kind]}
                          </span>
                          <div className="text-slate-700">
                            <span className="font-mono font-semibold text-slate-900 mr-1.5">
                              [{ch.module}]
                            </span>
                            <span>{ch.text[locale]}</span>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Impacted Modules Strip */}
                    <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100 text-[11px]">
                      <span className="text-slate-400 mr-1">{copy.modulesLabel}:</span>
                      {note.modules.map((mod) => (
                        <span
                          key={mod}
                          className="font-mono text-slate-600 bg-slate-50 border border-slate-200 rounded px-2 py-0.5"
                        >
                          {mod}
                        </span>
                      ))}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
