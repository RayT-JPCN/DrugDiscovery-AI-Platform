import type { Locale } from '../i18n/types';

export const APP_VERSION = 'v1.36.0';

export type ReleaseCategory = 'science' | 'targets' | 'platform' | 'ui';
export type ChangeKind = 'added' | 'enhanced' | 'validated';

export interface StructuredChangeItem {
  kind: ChangeKind;
  module: string;
  text: Record<Locale, string>;
}

export interface VersionReleaseNote {
  version: string;
  date: string;
  timestamp: string;
  releaseType: 'Major' | 'Minor' | 'Patch';
  category: ReleaseCategory;
  tag: Record<Locale, string>;
  summary: Record<Locale, string>;
  highlights: Record<Locale, string[]>;
  changes: StructuredChangeItem[];
  modules: string[];
}

export const PRODUCT_NAV_LABEL: Record<Locale, string> = {
  zh: '产品档案',
  ja: 'プロダクト',
  en: 'Product',
};

export const VERSION_UP_NOTES: VersionReleaseNote[] = [
  {
    version: 'v1.36.0',
    date: '2026-12-25',
    timestamp: '2026-12-25 19:20 PST',
    releaseType: 'Minor',
    category: 'platform',
    tag: {
      zh: '最新版本 · 双模型并行对冲竞速与种子确定性复现、母核全位点帕累托定向改构、跨刷新防丢失与管线 R0→Rk 对照 / SDF+CSV 合成交付包',
      ja: '最新 · デュアルモデル並列レース＆シード決定論再現・母核マルチサイトパレート改変・リロード復元＆パイプライン R0→Rk 2D比較 / SDF+CSV 合成納品パック',
      en: 'Latest · Hedged Dual-Model Parallel Race & Seed Determinism, Multi-Site Parent-Preserving Pareto Optimizer, Discovery Refresh Persistence, and Pipeline R0→Rk Comparison / Chemist SDF+CSV Pack',
    },
    summary: {
      zh: '完成 v1.36.0 全链路稳定性与药化交付升级：1）将 Stage 1 靶点挖掘、SSE 从头分子生成与多轮先导进化统一升级为双模型并行对冲竞速（3s 自动开启快速通道）与实时结果缓存，彻底治理超时回退、模板缓存污染及 BRAF/V600E 模板串台；2）研究工作台定向改构器升级为母核保真全位点帕累托扫描，区分正向增益与帕累托权衡；3）AI 新药发现页支持跨刷新（F5）自动恢复全阶段进度与进化轨迹，推入管线直接记录采纳的进化分子（R2）而不清空会话；4）管线卡全面上线来源徽章、指标变化标签、可展开 R0→Rk 双分子 2D 对照、一键回流工作台深度评估及化学家交付包（多分子 SDF + 合成清单 CSV）。',
      ja: 'Stage 1 標的探索・SSE 新規分子生成・多段階リード進化にデュアルモデル並列レースとライブキャッシュを導入し、タイムアウトやテンプレート混入を根本解消。さらに母核マルチサイトパレート改変、F5 リロード自動復元、パイプラインの来歴バッジ・R0→Rk 2D比較・ワークスペース再読込・SDF/CSV 合成納品パックを一括実装。',
      en: 'Delivers end-to-end reliability and med-chem delivery upgrades: (1) Unified hedged dual-model parallel race (3s fast hedge) and live-only caching across Stage 1 target discovery, SSE de novo generation, and multi-round lead evolution, eliminating timeouts, fallback cache poisoning, and cross-target BRAF/V600E bleed; (2) Multi-site parent-preserving Pareto scan in the Targeted Lead Optimizer; (3) Cross-refresh (F5) Discovery session persistence and evolved-round pipeline promotion without resetting Stage 1–5; (4) Pipeline provenance badges, collapsible side-by-side R0→Rk 2D comparison, one-click Workspace handoff, and multi-molecule SDF + CSV chemist synthesis packs.',
    },
    highlights: {
      zh: [
        'Stage 1 靶点挖掘、SSE 从头生成与多轮先导进化全面接入 18s 双模型并行对冲竞速与实时缓存，显著降低超时率。',
        '修复非 BRAF 靶点改构串台并升级为母核全位点扫描（氮杂扫描/氟封端/极性微调），优先输出正向增益与帕累托权衡改构体。',
        'AI 新药发现页支持 F5 跨刷新自动恢复 Stage 1–5 与进化轨迹，推入管线自动写入进化分子 Rk 与完整血缘备注且不重置会话。',
        '研发管线卡新增来源徽章、ΔMPO/FIH/SafetyScreen-8/FTO 指标徽章、R0→Rk 双分子 2D 对照、载入工作台深度评估与 SDF/CSV 一键导出。',
      ],
      ja: [
        'Stage 1・SSE 生成・リード進化に 18 秒デュアルモデル並列レースとライブキャッシュを統合。',
        'BRAF/V600E 混入を根絶し、母核保真マルチサイトパレート改変スキャンへ刷新。',
        '発見セッションの F5 リロード自動復元と、進化分子 Rk をそのまま記録するパイプライン昇格を実現。',
        'パイプラインカードに来歴バッジ・R0→Rk 2D 構造比較・ワークスペース連携・SDF/CSV 納品出力を追加。',
      ],
      en: [
        '18s hedged dual-model parallel race + live-only caching across Stage 1 discovery, SSE de novo, and lead evolution.',
        'Eliminated cross-target BRAF/V600E bleed and upgraded Lead Optimizer to multi-site parent-preserving Pareto scanning.',
        'Cross-refresh Discovery session auto-restore and evolved-round (Rk) pipeline promotion without clearing Stage 1–5.',
        'Pipeline provenance badges, collapsible R0→Rk 2D structure comparison, Workspace handoff, and SDF/CSV chemist delivery pack.',
      ],
    },
    changes: [
      {
        kind: 'enhanced',
        module: 'server.ts / LeadEvolutionPanel / DiscoveryAutopilotView',
        text: {
          zh: '上线 reusable 双模型并行对冲竞速（3s fast hedge）与实时结果缓存，修复进化器熔断误触发与回退模板污染种子缓存问题。',
          ja: 'デュアルモデル並列レースとライブキャッシュを導入し、タイムアウト・サーキットブレーカー誤発火・テンプレート汚染を解消。',
          en: 'Introduced reusable hedged dual-model parallel race (3s fast hedge) and live-only caching across discovery & evolution APIs.',
        },
      },
      {
        kind: 'enhanced',
        module: 'moaLeadOptimizer / v137PlatformUpgrades',
        text: {
          zh: '修复 LPAR1 等非 BRAF 靶点的 V600E 模板串台，新增母核全位点化学改构扫描与 POSITIVE_GAIN / PARETO_TRADEOFF 分层排序。',
          ja: '非 BRAF 標的への V600E テンプレート混入を修正し、母核マルチサイト改変＆パレート分類を導入。',
          en: 'Eliminated BRAF V600E template bleed on non-BRAF targets and added multi-site parent-preserving Pareto analog scanning.',
        },
      },
      {
        kind: 'added',
        module: 'DiscoveryAutopilotView / ProgramPipelineCard / App',
        text: {
          zh: '新增 AI 新药发现跨刷新持久化与「清空会话新建」、管线卡来源徽章、可展开 R0→Rk 2D 对照、「载入工作台深度评估」及 SDF/CSV 合成交付包导出。',
          ja: '発見セッションの自動保存・復元、パイプライン来歴バッジ、R0→Rk 2D 比較ドロワー、ワークスペース読込、SDF/CSV 出力を追加。',
          en: 'Added Discovery refresh persistence, Pipeline provenance badges, collapsible R0→Rk 2D comparison, Workspace handoff, and SDF/CSV export packs.',
        },
      },
    ],
    modules: ['Hedged Dual-Model Race', 'Multi-Site Pareto Optimizer', 'Discovery Persistence', 'Pipeline Provenance & SDF Pack'],
  },
  {
    version: 'v1.35.0',
    date: '2026-12-24',
    timestamp: '2026-12-24 09:00 PST',
    releaseType: 'Minor',
    category: 'science',
    tag: {
      zh: '湿实验闭环 MMP 活性悬崖与 R-Group SAR 矩阵、DMPK 代谢软点与口服单室 PK 曲线仿真、实时 PubChem 2D FTO 撞库与骨架跃迁专利规避、后端路由瘦身与上游熔断 / AlphaFold 修复',
      ja: '湿実験クローズドループ MMP 活性クリフ＆R基 SAR マトリックス・DMPK 代謝ソフトスポット＆経口 PK 曲線シミュレータ・PubChem 2D FTO 類似検索＆スキャフォールドホッピング・API サーキットブレーカー＆AlphaFold 復旧',
      en: 'Wet-Lab MMP Activity Cliffs & R-Group SAR Matrix, DMPK Metabolic Soft Spots & Oral PK Curve Simulator, Live PubChem 2D FTO & Scaffold-Hopping Patent Evasion, Modular Share Router & Circuit Breakers / AlphaFold Fix',
    },
    summary: {
      zh: '完成 v1.35.0 四大研发决策跃升：1）新增湿实验闭环 MMP 活性悬崖与 R-Group SAR 矩阵引擎（自动承接 SDF 湿实验 IC50/LogS 标签，支持预测 vs 实测 pIC50 残差校准）；2）新增 DMPK 代谢软点（SoM）识别、一键阻断改构与 48h 游离血药浓度单室口服 PK 仿真器（QD/BID 与 IC90/hERG 安全窗口联动）；3）接入服务端白名单代理的实时 PubChem 2D 相似性 FTO 撞库与 4 组骨架跃迁生物电子等排体生成，支持 Markush FTO 需求书一键导出；4）拆分独立 sharesRouter 进一步瘦身主服务入口，上线跨上游 API 熔断状态机、修复 AlphaFold DB 403 探针并同步 3D 画布动态靶点 HUD。',
      ja: '湿実験 IC50 データを自動連携する MMP 活性クリフ＆R1×R2 SAR マトリックス、CYP 酸化ソフトスポット検出＆48時間経口遊離薬物 PK シミュレータ、PubChem 2D 類似検索 FTO スクリーニング＆骨格ホッピング提案、さらにサーキットブレーカーと AlphaFold 疎通修正を一挙実装。',
      en: 'Delivers four high-impact upgrades: (1) Wet-lab closed-loop MMP Activity Cliff & R1×R2 SAR Matrix with SDF IC50/LogS tag handoff and predicted-vs-observed pIC50 calibration; (2) Preclinical DMPK Site-of-Metabolism (SoM) blocking & 48h unbound oral PK simulator (QD/BID, Free IC90 & hERG ceiling); (3) Server-proxied live PubChem 2D FTO similarity screening with 4 bioisosteric scaffold-hopping proposals and Markush memo export; (4) Extracted sharesRouter, shared upstream API circuit breakers, AlphaFold DB probe fix, and synced 3D viewport HUD.',
    },
    highlights: {
      zh: [
        '湿实验闭环 MMP 活性悬崖与 R1×R2 SAR 热力矩阵，无缝打通 SDF 湿实验标签并实时计算 pIC50 MAE/RMSE/r。',
        'DMPK CYP 代谢软点（SoM）阻断改构 + 48h 游离血药浓度口服 PK 仿真器（可调剂量、QD/BID 与靶点 IC50）。',
        '实时 PubChem 2D FTO 相似性撞库代理（带白名单/LRU缓存/熔断保护）、4 组骨架跃迁候选与 Markush 备忘录导出。',
        '拆分独立 sharesRouter 瘦身后端架构，修复 AlphaFold DB 探针（HTTP 200），3D 画布 HUD 与实测 PDB 实时同步。',
      ],
      ja: [
        'SDF 湿実験タグ連携の MMP 活性クリフ＆R1×R2 SAR マトリックスと pIC50 残差較正。',
        'CYP 代謝ソフトスポット保護改変＋48時間経口遊離 PK 曲線シミュレータ（QD/BID 切替）。',
        'PubChem 2D 類似検索 FTO プロキシ・骨格ホッピング候補生成・Markush 依頼書出力。',
        'sharesRouter 分離・AlphaFold 疎通修復・サーキットブレーカー表示・3D HUD 同期。',
      ],
      en: [
        'Wet-lab closed-loop MMP Activity Cliff & R1×R2 SAR matrix with SDF IC50/LogS handoff and pIC50 calibration.',
        'DMPK metabolic soft-spot blocking & interactive 48h unbound oral PK simulator (dose, QD/BID, target IC50).',
        'Live PubChem 2D FTO prior-art proxy (allowlisted, LRU-cached, circuit-broken) with 4 scaffold-hopping analogs.',
        'Extracted sharesRouter, AlphaFold DB probe fix (HTTP 200), circuit-breaker telemetry, and synced 3D PDB HUD.',
      ],
    },
    changes: [
      {
        kind: 'added',
        module: 'v135Engine / MmpActivityCliffSarCard',
        text: {
          zh: '新增 MMP 匹配分子对活性悬崖识别、R1×R2 取代基 SAR 矩阵及湿实验 IC50 残差校准散点图，自动承接 SDF 湿实验标签。',
          ja: 'MMP 活性クリフ・R1×R2 SAR マトリックス・湿実験 IC50 較正プロットを追加。',
          en: 'Added MMP activity cliff detection, R1×R2 SAR matrix, and wet-lab pIC50 calibration linked to SDF wet-lab tags.',
        },
      },
      {
        kind: 'added',
        module: 'DmpkSomPkSimulatorCard',
        text: {
          zh: '新增 CYP 代谢软点定位与阻断改构一键入池，以及 48h 单室口服游离血药浓度 PK 曲线仿真器。',
          ja: 'CYP 代謝ソフトスポット検出・改変体追加および 48 時間経口 PK シミュレータを追加。',
          en: 'Added CYP soft-spot detection with 1-click blocked analog handoff and 48h unbound oral PK curve simulator.',
        },
      },
      {
        kind: 'added',
        module: 'v135Router / LivePubChemFtoCard',
        text: {
          zh: '新增 /api/external/pubchem-similarity 白名单代理接口、实时 FTO 碰撞评估、骨架跃迁方案与 Markush 检索书导出。',
          ja: 'PubChem 2D 類似検索プロキシ API・リアルタイム FTO 評価・骨格ホッピング提案を追加。',
          en: 'Added /api/external/pubchem-similarity allowlisted proxy, live FTO prior-art table, scaffold hopping, and Markush export.',
        },
      },
      {
        kind: 'enhanced',
        module: 'sharesRouter / v134Router / MolecularDocking3DView',
        text: {
          zh: '独立拆分 sharesRouter，修复 AlphaFold DB 探针至 HTTP 200，接入全局上游熔断器并同步 3D 视口动态靶点 HUD。',
          ja: 'sharesRouter 分離・AlphaFold 疎通修復・サーキットブレーカー統合・3D ビューポート HUD 同期を実施。',
          en: 'Extracted sharesRouter, fixed AlphaFold DB probe (HTTP 200), wired upstream circuit breakers, and synced 3D PDB HUD.',
        },
      },
    ],
    modules: ['v135Engine', 'v135Router', 'sharesRouter', 'MmpActivityCliffSarCard', 'DmpkSomPkSimulatorCard', 'LivePubChemFtoCard'],
  },
  {
    version: 'v1.34.0',
    date: '2026-12-23',
    timestamp: '2026-12-23 18:00 PST',
    releaseType: 'Minor',
    category: 'science',
    tag: {
      zh: '真实 PDB/AlphaFold 原子坐标注入与残基点击聚焦联动、工业级 MDL V2000 SDF/MOL 双向导入导出、BD 脱敏只读数据室（水印/有效期）与分子级团队审评批注、6 大科研 API 实时连通自检',
      ja: '実測 PDB/AlphaFold 原子座標注入＆残基フォーカス連携・MDL V2000 SDF/MOL 双方向入出力・BD 匿名データルーム＆分子単位チームレビュー・6大科学 API 疎通セルフチェック',
      en: 'Real PDB/AlphaFold Atomic 3D Injection & Residue Click-to-Focus, Industrial MDL V2000 SDF/MOL Bidirectional Interop, Redacted BD Data Room & Molecule-Level Review Threads, Live 6-API Health Self-Check',
    },
    summary: {
      zh: '完成 v1.34.0 四大专业级跃升：1）3D 对接接入真实 RCSB PDB / AlphaFold 原子坐标解析接口，一键载入真实蛋白 Cα 骨架、6 Å 口袋残基与共晶小分子配体，点击下方残基诊断卡自动拉近 Three.js 镜头并点亮聚焦信标；2）工作台批量导入新增标准 MDL V2000 .sdf/.mol 化学文件解析（含 V2000 图拓扑还原 SMILES 与湿实验 IC50/LogS 标签提取），多模型预测页与 AI 新药发现页支持一键导出含完整 MPO/安全性/手性/SA 标签的 .sdf 化合物库；3）只读审评链接升级为 BD 尽调脱敏数据室（服务端脱敏隐藏 SMILES、防泄密对角水印、7/30 天自动过期），分子预测页新增跨职能（药化/DMPK/毒理/生物）审评批注线程并支持云端同步；4）后端拆分独立模块化路由并在平台架构页新增 6 大权威科研 API 实时连通性与延迟自检面板。',
      ja: '実測 PDB/AlphaFold 原子座標の 3D 画布注入と残基フォーカス連携、MDL V2000 SDF/MOL の双方向入出力、サーバー側 SMILES マスキング・透かし・期限付き BD データルーム＆分子レビュー機能、さらに 6 大外部科学 API のリアルタイム疎通セルフチェックを搭載。',
      en: 'Ships four major production upgrades: (1) Real RCSB PDB / AlphaFold atomic coordinate injection (Cα trace, 6 Å pocket residues, co-crystal HETATM ligand) with click-to-focus residue camera linkage in 3D Docking; (2) Standard MDL V2000 .sdf/.mol bidirectional import (graph-to-SMILES + wet-lab IC50/LogS tags) and attribute-enriched .sdf export across Predictions & Discovery; (3) BD Due-Diligence Redacted Data Room (server-side SMILES masking, diagonal watermark, 7/30-day expiry) plus molecule-level cross-functional review threads synced to cloud; (4) Modular backend routers with a live 6-API scientific connectivity & latency self-check dashboard.',
    },
    highlights: {
      zh: [
        '3D 对接一键载入实测 RCSB PDB / AlphaFold 原子坐标与共晶配体，点击残基冲突卡联动聚焦 Three.js 镜头。',
        '标准 MDL V2000 .sdf/.mol 双向互通：支持导入湿实验 IC50/LogS 标签及一键导出 Maestro/ChemDraw 兼容 .sdf 库。',
        'BD 尽调脱敏只读数据室（服务端 SMILES 隐藏 + 对角水印 + 有效期）与分子级跨职能审评批注线程。',
        '模块化后端路由拆分 + 平台架构页 6 大权威科研 API（UniProt/RCSB/AlphaFold/PubChem/ChEMBL/ClinicalTrials）实时自检。',
      ],
      ja: [
        '実測 RCSB PDB / AlphaFold 原子座標の 3D 読み込みと残基カードクリック連動フォーカス。',
        'MDL V2000 .sdf/.mol 双方向対応（湿実験タグ抽出＆Maestro/ChemDraw 互換 SDF 書き出し）。',
        'BD 向け SMILES 匿名化・透かし・有効期限付きデータルームと分子単位チームレビュー。',
        'モジュール化バックエンドルーター＆6 大外部科学 API リアルタイム疎通・遅延パネル。',
      ],
      en: [
        'Live RCSB PDB / AlphaFold atomic 3D injection with click-to-focus residue camera linkage.',
        'Standard MDL V2000 .sdf/.mol bidirectional import (wet-lab tags) & attribute-enriched .sdf export.',
        'BD Redacted Read-Only Data Room (server-side SMILES mask, watermark, expiry) & molecule review threads.',
        'Modular backend routers + Live 6-API scientific connectivity & latency self-check dashboard.',
      ],
    },
    changes: [
      {
        kind: 'added',
        module: 'v134Router / MolecularDocking3DView',
        text: {
          zh: '新增 /api/structure/pdb-coords 实测原子坐标解析接口，3D 画布支持真实蛋白口袋与共晶配体渲染及点击残基卡聚焦联动。',
          ja: '/api/structure/pdb-coords 実測原子座標 API と残基クリック連動カメラフォーカスを追加。',
          en: 'Added /api/structure/pdb-coords live atomic parser with real pocket/co-crystal rendering and click-to-focus residue linkage.',
        },
      },
      {
        kind: 'added',
        module: 'sdfInteropEngine / BatchImportPanel / DiscoveryAutopilotView',
        text: {
          zh: '新增标准 MDL V2000 .sdf/.mol 解析与属性增强 .sdf 导出引擎，贯通工作台导入、预测页与新药发现页。',
          ja: '標準 MDL V2000 .sdf/.mol 解析・属性付きエクスポートをワークスペース・予測・探索へ統合。',
          en: 'Added MDL V2000 .sdf/.mol parser and attribute-tagged .sdf exporter across Workspace, Predictions, and Discovery.',
        },
      },
      {
        kind: 'added',
        module: 'SharedSnapshotReadOnlyView / MoleculeReviewThreadCard',
        text: {
          zh: '只读分享支持服务端 SMILES 脱敏、水印与过期失效（HTTP 410）；预测页新增分子级跨职能审评批注线程。',
          ja: 'サーバー側 SMILES マスキング・透かし・期限切れ対応および分子単位レビュー機能を追加。',
          en: 'Added server-side SMILES redaction, watermark, and HTTP 410 expiry for BD shares plus molecule-level review threads.',
        },
      },
      {
        kind: 'added',
        module: 'externalDbRouter / SystemHealthSelfCheckCard',
        text: {
          zh: '拆分 externalDbRouter 与 v134Router，并在平台架构页上线 6 大外部科研 API 实时连通性与延迟自检面板。',
          ja: 'externalDbRouter・v134Router を分離し、6 大外部科学 API リアルタイム疎通パネルを追加。',
          en: 'Extracted externalDbRouter and v134Router with a live 6-API connectivity & latency self-check card in Platform view.',
        },
      },
    ],
    modules: [
      'v134Router.ts',
      'externalDbRouter.ts',
      'sdfInteropEngine.ts',
      'v134Engine.ts',
      'MoleculeReviewThreadCard.tsx',
      'SystemHealthSelfCheckCard.tsx',
    ],
  },
  {
    version: 'v1.33.0',
    date: '2026-12-21',
    timestamp: '2026-12-21 16:50 PST',
    releaseType: 'Minor',
    category: 'science',
    tag: {
      zh: '任意靶点 RCSB/AlphaFold 3D 直连与口袋冲突修补、DMTA 谱系与立项驾驶舱持久化审批留痕、逆合成市售砌块分级与 CRO 报价单、全局角色聚焦预设与百级分子非阻塞批量引擎',
      ja: '最新 · 任意標的 RCSB/AlphaFold 3D 構造連携＆ポケット修復・DMTA 系統樹＆意思決定監査ログ永続化・逆合成試薬在庫＆CRO RFQ・ロール別プリセット＆非ブロッキング一括解析',
      en: 'Latest · Arbitrary-Target RCSB/AlphaFold Live 3D & Pocket-Guided Repair, Persistent DMTA Lineage & Governance Audit Trail, Retrosynthesis Building-Block Availability & CRO RFQ Brief, Global Role Focus & Non-Blocking Batch Engine',
    },
    summary: {
      zh: '围绕 3D 结构设计、团队持久化治理、合成落地与大规模筛选性能完成四大升级：1）3D 对接页支持任意靶点（WEE1、NLRP3、RIPK1 等）实时解析 UniProt/RCSB PDB/AlphaFold DB 结构并诊断残基位阻与氢键缺失，一键生成 3D 修补改构体回流工作台；2）DMTA 进化谱系树新增云端归档与 JSON 谱系导出/恢复，跨项目驾驶舱审批状态与批注自动持久化并写入带时间戳的审批审计留痕表；3）逆合成路线树与 AI 新药发现卡片同步标注市售砌块可得性分级（现货/定制/专属）、PubChem 检索直链与一键导出 CRO 合成委托需求书（RFQ .md）；4）顶部栏新增全局角色聚焦切换（全量/药化合成/毒理与生物/BD 立项），批量导入升级为分片异步非阻塞校验引擎并拆出模块化后端路由。',
      ja: 'SBDD 3D 構造解析とポケット修復、DMTA 系統樹・意思決定監査ログの永続化、逆合成ビルディングブロック在庫分類＆CRO RFQ 出力、グローバルロール切替と非ブロッキングバッチ処理エンジンを搭載。',
      en: 'Delivers four end-to-end production upgrades: (1) Live UniProt/RCSB PDB/AlphaFold arbitrary-target structure resolver & pocket-guided 3D repair inside 3D Docking; (2) Persistent DMTA lineage snapshots/cloud archive and Firestore-backed Portfolio Governance Audit Trail; (3) Retrosynthesis building-block availability tiers (Stock/MTO/Custom), PubChem links, and 1-click CRO RFQ (.md) export across Discovery and Predictions; (4) Top-bar Global Role Focus switcher synchronized across tabs plus a non-blocking chunked batch SMILES validator.',
    },
    highlights: {
      zh: [
        '3D 对接支持任意靶点实时解析 RCSB PDB / AlphaFold 结构、残基冲突诊断与一键 3D 定向修补回流工作台。',
        'DMTA 进化树支持云端归档与 JSON 谱系恢复；组合驾驶舱审批状态回写持久化档案并生成审计留痕。',
        '逆合成路线与 AI 新药发现卡片内置市售砌块可得性分级、PubChem 直链与一键导出 CRO 合成需求书（RFQ）。',
        '顶部栏跨页角色聚焦切换（药化/毒理/BD）+ 百级 SMILES 分片异步非阻塞导入校验引擎。',
      ],
      ja: [
        '任意標的 RCSB PDB / AlphaFold 構造リアルタイム取得＆ポケット衝突 3D 修復。',
        'DMTA 系統樹のクラウド保存＆ JSON 復元、ポートフォリオ承認監査ログ永続化。',
        '逆合成ビルディングブロック在庫分類・PubChem 直リンク・CRO RFQ ワンクリック出力。',
        'グローバルロール切替バー＋360件超 SMILES 非ブロッキング分割検証エンジン。',
      ],
      en: [
        'Live arbitrary-target RCSB PDB / AlphaFold resolver + pocket-guided 3D repair analogs.',
        'Persistent DMTA lineage snapshots & cloud sync + Portfolio Governance Audit Trail.',
        'Retrosynthesis building-block availability tiers, PubChem links & 1-click CRO RFQ Brief (.md).',
        'Global TopBar role focus switcher + non-blocking chunked batch SMILES validator.',
      ],
    },
    changes: [
      {
        kind: 'added',
        module: 'v133Router / LiveStructurePocketRepairCard',
        text: {
          zh: '新增任意靶点 UniProt/RCSB/AlphaFold 实时结构解析 API 与 3D 口袋冲突修补引擎，支持一键回流工作台。',
          ja: '任意標的の UniProt/RCSB/AlphaFold 構造解決 API と 3D ポケット修復エンジンを追加。',
          en: 'Added live UniProt/RCSB/AlphaFold structure resolver API and pocket-guided 3D repair analog generator.',
        },
      },
      {
        kind: 'enhanced',
        module: 'DmtaClosedLoopLineageCard / PortfolioDecisionCockpitCard',
        text: {
          zh: '打通 DMTA 谱系快照导出恢复、云端归档以及立项驾驶舱审批持久化回写与审计留痕记录。',
          ja: 'DMTA 系統樹のスナップショット復元とポートフォリオ承認の永続化監査ログを実装。',
          en: 'Added DMTA lineage snapshot import/export, cloud sync, and persistent Portfolio Governance Audit Trail.',
        },
      },
      {
        kind: 'enhanced',
        module: 'RetrosynthesisTreeCard / DiscoveryAutopilotView',
        text: {
          zh: '为逆合成路线与 De Novo 候选新增市售砌块可得性分级、PubChem 直链与一键导出 CRO 合成报价需求书。',
          ja: '逆合成と De Novo カードに試薬在庫分類・PubChem リンク・CRO RFQ 出力を統合。',
          en: 'Added commercial availability tiers, PubChem lookup links, and 1-click CRO RFQ Markdown export.',
        },
      },
      {
        kind: 'enhanced',
        module: 'TopBar / BatchImportPanel / v133Engine',
        text: {
          zh: '新增全局跨页角色聚焦切换器与分片异步非阻塞 SMILES 批量校验引擎（支持进度显示与随时取消）。',
          ja: 'グローバルロール切替とキャンセル可能な非ブロッキング分割 SMILES バッチ検証を実装。',
          en: 'Added global cross-tab role focus switcher and cancellable non-blocking chunked SMILES batch validator.',
        },
      },
    ],
    modules: [
      'v133Engine',
      'v133Router',
      'LiveStructurePocketRepairCard',
      'DmtaClosedLoopLineageCard',
      'PortfolioDecisionCockpitCard',
      'RetrosynthesisTreeCard',
      'BatchImportPanel',
      'TopBar',
    ],
  },
  {
    version: 'v1.32.0',
    date: '2026-12-21',
    timestamp: '2026-12-21 08:30 PST',
    releaseType: 'Minor',
    category: 'platform',
    tag: {
      zh: 'SSE 流式硬约束 De Novo 与母核锁定、真实 DMTA 湿实验闭环代际谱系树、性质预测 34+ 卡片按需懒加载与分页、真实外库自动锚定 + 跨项目四维立项驾驶舱与规范评审包',
      ja: 'SSE ストリーミング制約付き De Novo・実測 DMTA 閉ループ進化系統樹・34+ カード遅延ロード＆ページネーション・外部 DB 自動アンカー＆ポートフォリオ意思決定コックピット',
      en: 'SSE Streaming Constrained De Novo & Scaffold Lock, Closed-Loop DMTA Wet-Lab Lineage Tree, 34+ Lazy-Split Dashboard Modules + Pagination, Live Bio-Anchoring & 4D Portfolio Decision Cockpit',
    },
    summary: {
      zh: '全面落地四大核心架构与科研闭环升级：1）SSE 流式约束驱动 De Novo——新增药化硬约束面板（母核锁定 Scaffold Lock、MW/cLogP/TPSA/HBD 窗、零 PAINS/hERG/反应性基团）与可中止/重试的 SSE 实时推流通道，逐分子标注硬约束合规徽章；2）真实 DMTA 湿实验闭环进化——自动诊断预测 vs 实测 IC50 残差与正向锚点/负向悬崖，反哺生成 Gen N+1 优化分子并构建可交互 Hit→Gen 1→Gen 2 谱系树；3）架构瘦身与极致性能——将性质预测页 34+ 重型科学卡片改造为按需懒加载分包，落地 8/20/50/全部候选矩阵分页与摘要精简视图，拆出独立后端路由模块并引入 LRU+TTL 外库响应缓存；4）真实外库自动锚定与立项组合驾驶舱——Stage 1/2 自动并发锚定 ChEMBL 参照配体（支持一键设为母核锁定）、ClinicalTrials 临床终止信号与 PubMed 文献，历史页新增 2–5 管线四维风险-收益象限驾驶舱与 {日期}_{靶点}_Portfolio_ReviewPack 一键规范评审包导出。',
      ja: '4 大柱を実装：1）SSE ストリーミング制約付き De Novo と骨格ロック；2）実測残差フィードバックによる DMTA Gen N+1 進化系統樹；3）34+ 重厚モジュールの動的コード分割・ページネーション・バックエンド LRU キャッシュ；4）ChEMBL/ClinicalTrials/PubMed 自動アンカー＆ 4 次元ポートフォリオコックピットと標準化レビューパック出力。',
      en: 'Delivers four major scientific & architectural upgrades: (1) SSE Streaming Constraint-Driven De Novo with Scaffold Lock, MW/cLogP/TPSA/HBD bounds, PAINS/hERG exclusion, live abort/retry, and per-card compliance badges; (2) Closed-Loop DMTA Wet-Lab Evolution translating prediction-vs-assay residuals into Gen N+1 analogs with an interactive Hit→Gen 1→Gen 2 lineage tree; (3) Performance & Modularity via 34+ lazy-loaded code-split dashboard modules, 8/20/50/All paginated & compact batch matrix, modular server router, and LRU+TTL caching; (4) Live Bio-Anchoring (ChEMBL ligands with 1-click Scaffold Lock, ClinicalTrials termination signals, PubMed) plus a 4D Cross-Program Portfolio Decision Cockpit with standardized {Date}_{Target}_Portfolio_ReviewPack export.',
    },
    highlights: {
      zh: [
        'SSE 实时流式 De Novo + 药化硬约束（母核锁定 / MW / cLogP / TPSA / 零 PAINS & hERG），支持随时中止与单步重试。',
        'DMTA 湿实验残差闭环进化与 Hit→Gen 1→Gen 2 交互谱系树，直出 ΔpIC50、ΔMPO、SafetyScreen 星级净增益。',
        '34+ 重型分析卡片真懒加载分包 + 8/20/50/全部矩阵分页与摘要模式 + 后端模块化路由与 LRU+TTL 缓存。',
        'Stage 1/2 真实外库自动锚定 + 跨项目四维立项组合驾驶舱与 {日期}_{靶点}_Portfolio_ReviewPack 规范评审包导出。',
      ],
      ja: [
        'SSE ストリーミング制約付き De Novo（骨格ロック・物性窓・PAINS/hERG 排除・中断/再試行対応）。',
        '湿実験残差フィードバックによる DMTA 閉ループ進化と Gen N→N+1 系統樹。',
        '34+ 科学カードの遅延コード分割＋ページネーション＋サーバー LRU キャッシュ。',
        '外部バイオ DB 自動アンカー＆ 4 次元ポートフォリオ意思決定コックピットと標準化レビューパック出力。',
      ],
      en: [
        'SSE Streaming Constrained De Novo (Scaffold Lock, property box, PAINS/hERG exclusion, abort/retry).',
        'Closed-Loop DMTA Wet-Lab Residual Evolution with interactive Hit→Gen 1→Gen 2 lineage tree.',
        '34+ lazy-split PredictionDashboard cards, paginated/compact candidate table & modular LRU-cached API.',
        'Live ChEMBL/ClinicalTrials/PubMed bio-anchoring & 4D Cross-Program Portfolio Cockpit + Review Pack export.',
      ],
    },
    changes: [
      {
        kind: 'added',
        module: 'v132Router / DeNovoConstraintStreamPanel / v132Engine',
        text: {
          zh: '新增 POST /api/discovery/de-novo/stream 实时推流接口、药化硬约束面板（母核锁定/理化窗/PAINS/hERG 避让）与卡片级约束合规徽章。',
          ja: 'SSE ストリーミング De Novo API と薬化ハード制約パネル・カード合規バッジを追加。',
          en: 'Added SSE streaming de novo endpoint, MedChem hard constraint panel with Scaffold Lock, and per-card compliance badges.',
        },
      },
      {
        kind: 'added',
        module: 'DmtaClosedLoopLineageCard / v132Router',
        text: {
          zh: '新增湿实验残差诊断、POST /api/dmta/next-generation 与交互式 Hit→Gen 1→Gen 2 代际进化谱系树。',
          ja: '実測残差診断・Gen N+1 API・インタラクティブ進化系統樹を追加。',
          en: 'Added wet-lab residual learner, closed-loop Gen N+1 API, and interactive DMTA lineage tree.',
        },
      },
      {
        kind: 'enhanced',
        module: 'PredictionDashboard / server / v132Engine',
        text: {
          zh: '34+ 重型科学分析卡片升级为按需懒加载分包，候选矩阵支持 8/20/50/全部切换与摘要行模式，新增 LruTtlCache 缓存外库响应。',
          ja: '34+ モジュールを遅延ロード化し、テーブルページネーションと LRU キャッシュを実装。',
          en: 'Converted 34+ heavy dashboard cards to lazy-loaded chunks, added 8/20/50/All pagination & compact mode, and added server LRU+TTL cache.',
        },
      },
      {
        kind: 'added',
        module: 'BioAnchorEvidenceCard / PortfolioDecisionCockpitCard',
        text: {
          zh: '新增 Stage 1/2 真实外库自动锚定卡片（支持 ChEMBL 配体一键母核锁定）及历史页 4D 跨项目组合驾驶舱与规范评审包导出。',
          ja: '外部 DB 自動アンカーカードと 4 次元ポートフォリオ意思決定コックピット＆標準化レビューパック出力を追加。',
          en: 'Added Stage 1/2 live bio-anchoring card with 1-click scaffold lock and 4D Portfolio Decision Cockpit with standardized review pack export.',
        },
      },
    ],
    modules: ['v132Engine', 'v132Router', 'DeNovoConstraintStreamPanel', 'BioAnchorEvidenceCard', 'DmtaClosedLoopLineageCard', 'PortfolioDecisionCockpitCard'],
  },
  {
    version: 'v1.31.0',
    date: '2026-12-20',
    timestamp: '2026-12-20 08:50 PST',
    releaseType: 'Minor',
    category: 'platform',
    tag: {
      zh: '最新版本 · 靶点分流回退治理与防误导告警、Safety-First 安全性优先排序与高脱靶红标、分步/全自动双模式与确定性重评分、FTO 非专利角标/逆合成砌块可得性、2D SVG 轻量化快照与 Chunk 自愈',
      ja: '最新 · 標的別テンプレート分離とフォールバック警告・自動アーカイブ遮断、Safety-First 優先ソートと高アラート赤標、ステップ実行／全自動切替＆確定論的リスコア、FTO 非特許バッジ＆逆合成ビルディングブロック可視化、2D SVG スナップショット軽量化',
      en: 'Latest · Target-Differentiated Fallback Governance & Auto-Archive Guard, Safety-First Ranking & High-ALERT Lead Banners, Step-by-Step vs Full-Auto Mode + Deterministic Rescore, FTO Non-Patent Badges & Retrosynthesis Building Blocks, and >75% Lighter 2D SVG DOM Snapshots',
    },
    summary: {
      zh: '针对真实端到端压测中发现的高严重度缺陷与关键体验缺口进行系统性根治与加固：1）根治回退模式 de novo「靶点不敏感」隐患（#15）——为 RIPK1/LRRK2/PKMYT1/ATR/PRMT5/LPAR1/PDE4B/PTPN11/TEAD1/GSK3B/IRAK4/GCK 等全量靶点及任意自定义靶点建立靶点专属/哈希分流药化骨架库，彻底杜绝不同靶点输出相同 SMILES；回退触发时在顶部与每张分子卡片强制亮出「⚠ 模板回退生成（非靶点特异 de novo）」红标，并自动阻断写入历史对比库；新增「仅用确定性引擎重评分（不生成新分子）」降级直评模式，同时为后端 Gemini de novo 通道加入双模型快速重试队列；2）修复 MPO 排序安全性权重盲区（#16）——在全自动发现结题页与性质预测页全面上线「综合 MPO / 安全性优先（Safety-First）」一键切换与 SafetyScreen-8 五星评级，默认排序引入脱靶 ALERT 惩罚与同分决胜，对 ≥4/8 脱靶告警的 #1 候选在顶部弹出醒目红标警示并支持一键切换；3）明确按钮语义与触发范围（#17）——新增「分步可控模式（默认）/ 全自动模式（Stage 1→5）」显式开关，严格区分「1. 仅挖掘靶点（仅 Stage 1）」与「一键全流程（自动执行 Stage 1→5）」；4）补齐关键科学佐证与工程稳定性（#1/#3/#6/#8/#10/#11）——为非交互 2D 分子图 SVG 内部键/原子层开启无障碍折叠大幅削减 75%+ DOM 快照体积，强化 JS Chunk MIME 失配自愈；在 Stage 2 卡片补全逆合成步骤与市售现货/需定制砌块标签，在 FTO 数值旁直贴「非专利结论」角标并将 Markush 检索需求书按钮前置到顶栏，在结题页直接挂载三列排序一致性面板与一键跨靶点机制一致性校验。',
      ja: '実機検証で特定された高重大度欠陥を一括修正：1）フォールバック de novo の標的非依存問題を根治し、全標的別テンプレート＋ハッシュ分流・カード強制警告・自動アーカイブ遮断・確定論的リスコア専用モードおよび Gemini 高速リトライを実装；2）Safety-First 優先ソート・SafetyScreen-8 星評価・4/8 以上アラート時の赤標警告を追加；3）ステップ制御モードと全自動モードを明確分離；4）非インタラクティブ 2D SVG の内部ノードを折りたたみスナップショットを大幅軽量化し、逆合成ルート・市販試薬在庫バッジ・FTO 非特許バッジ・Markush 検索要件書ボタン・順位整合性パネルとクロス標的整合性監査を全画面に展開。',
      en: 'Resolves all high-severity defects and gaps surfaced in real-world end-to-end testing: (1) Eliminates target-insensitive fallback de novo (#15) by adding curated chemotype libraries for every target (RIPK1, LRRK2, PKMYT1, ATR, PRMT5, LPAR1, PDE4B, PTPN11, TEAD1, GSK3B, IRAK4, GCK) plus deterministic hash-salted differentiation for arbitrary custom targets, stamping unmissable per-card fallback warning badges, automatically blocking fallback runs from auto-archiving into Research History, adding a "Deterministic Rescore Only (No De Novo)" mode, and upgrading Gemini de novo with a fast 2-stage retry queue; (2) Fixes the MPO safety blindspot (#16) with 1-click Balanced MPO vs Safety-First sorting, SafetyScreen-8 star ratings & ALERT tie-breakers, and prominent crimson banners when #1 leads trigger >=4/8 off-target alerts; (3) Decouples Stage 1 vs Full Pipeline controls (#17) with an explicit Step-by-Step (Default) vs Full Auto (Stage 1→5) mode switcher; (4) Slashes 2D SVG accessibility snapshot bloat by >75% (#3), hardens JS chunk cache-mismatch recovery (#1), surfaces retrosynthesis routes & In-Stock/Custom building blocks on Stage 2 cards (#10), places inline Non-Patent Conclusion pills & prominent Markush Brief buttons at the top of Stage 2/5 and FTO cards (#8), and embeds the 3-column Ranking Consistency Panel (#6) and 1-click Cross-Target Consistency Audit (#11) directly into Discovery Autopilot and Predictions.',
    },
    highlights: {
      zh: [
        '根治回退模式靶点不敏感（#15）：全靶点分流模板 + 卡片级「⚠ 模板回退生成」强警示 + 阻断自动归档 + 确定性重评分直评模式。',
        'Safety-First 安全性优先排序（#16）：MPO 旁并列 SafetyScreen-8 五星与 ALERT 计数，≥4/8 脱靶红标警示并支持一键切换安全优先。',
        '分步/全自动双模式解耦（#17）：明确区分「仅挖掘靶点（仅 Stage 1）」与「一键全流程（Stage 1→5）」，恢复完整分步控制。',
        'FTO/逆合成与轻量化升级（#1/#3/#6/#8/#10）：SVG 快照体积锐减 75%+，Stage 2 展示逆合成步骤与市售砌块，FTO 旁直贴非专利角标与顶置 Markush 按钮。',
      ],
      ja: [
        '標的別フォールバック統制（#15）：全標的固有骨格＋カード強制警告＋自動アーカイブ遮断＋確定論的リスコア専用モード。',
        'Safety-First 優先ソート（#16）：SafetyScreen-8 星評価と 4/8 以上アラート赤標バナーを全自動発見・予測画面へ導入。',
        'ステップ制御／全自動分離（#17）：Stage 1 単独実行と Stage 1→5 全自動実行の操作範囲を明確化。',
        'SVG 軽量化＆逆合成/FTO 強化（#1/#3/#6/#8/#10）：スナップショット大幅削減、市販ビルディングブロック表示、FTO 非特許バッジと Markush 出力を前面配置。',
      ],
      en: [
        'Target-Specific Fallback Governance (#15): Zero duplicate SMILES across targets, mandatory per-card fallback warnings, blocked auto-archive & Deterministic Rescore-Only mode.',
        'Safety-First Ranking & High-ALERT Guard (#16): SafetyScreen-8 star ratings, ALERT tie-breaker, 1-click Safety-First toggle & crimson >=4/8 ALERT lead banners.',
        'Explicit Step-by-Step vs Full-Auto Control (#17): Clearly separates Stage 1-only target discovery from full Stage 1→5 execution.',
        'Lean 2D SVG Snapshots, Retrosynthesis & FTO Clarity (#1/#3/#6/#8/#10): >75% lighter SVG DOM tree, Stage 2 retrosynthesis + In-Stock blocks, inline Non-Patent badges & prominent Markush CTAs.',
      ],
    },
    changes: [
      {
        kind: 'added',
        module: 'DiscoveryAutopilotView / discoveryEngine / server',
        text: {
          zh: '全靶点专属药化回退库（含 RIPK1/LRRK2/PKMYT1/ATR/PRMT5/LPAR1/PDE4B/PTPN11/TEAD1 及任意自定义靶点哈希分流）、卡片级回退警示标、阻断自动归档、确定性重评分模式与 Gemini 双模型重试队列。',
          ja: '全標的別フォールバック骨格ライブラリ・カード強制警告・自動アーカイブ遮断・確定論的リスコア専用モード・Gemini 二段高速リトライを追加。',
          en: 'Added target-specific fallback chemotype libraries + arbitrary target hash salting, mandatory per-card fallback badges, auto-archive blocking, Deterministic Rescore-Only mode, and 2-stage Gemini retry.',
        },
      },
      {
        kind: 'added',
        module: 'discoveryEngine / DiscoveryAutopilotView / PredictionDashboard',
        text: {
          zh: '上线「综合 MPO / 安全性优先（Safety-First）」一键切换、SafetyScreen-8 星级与 ALERT 同分决胜、头号候选 ≥4/8 脱靶红标警示，以及结题页内嵌三列排序一致性面板与跨靶点机制一致性校验。',
          ja: 'Safety-First 優先ソート・SafetyScreen-8 星評価・高アラート赤標バナー・三列順位整合性パネル・ワンクリッククロス標的整合性監査を追加。',
          en: 'Added Safety-First ranking toggle, SafetyScreen-8 star ratings & ALERT tie-breaker, >=4/8 ALERT lead warning banners, embedded Ranking Consistency Panel, and 1-click Cross-Target Consistency Audit.',
        },
      },
      {
        kind: 'enhanced',
        module: 'Molecule2DViewer / lazyWithRetry / FtoPatentScannerCard',
        text: {
          zh: '为非交互 2D SVG 键/原子层添加 aria-hidden 大幅压缩快照体积；增强 JS Chunk 失配自愈；FTO 数值旁直贴「非专利结论」角标并将 Markush 需求书与 Stage 2 逆合成市售砌块信息前置展示。',
          ja: '非対話 2D SVG の内部ノードを aria-hidden 化してスナップショットを大幅軽量化し、JS チャンク自己修復・FTO 非特許バッジ・Markush 出力・Stage 2 逆合成市販試薬表示を強化。',
          en: 'Collapsed non-interactive 2D SVG bond/atom internals from accessibility snapshots, hardened JS chunk cache-mismatch recovery, added inline Non-Patent FTO pills + top-level Markush buttons, and surfaced Stage 2 retrosynthesis steps & building-block availability.',
        },
      },
    ],
    modules: [
      'Target-Specific Fallback Governance',
      'Safety-First Ranking Engine',
      'Deterministic Rescore-Only Mode',
      'Step-by-Step vs Full-Auto Control',
      'Stage 2 Retrosynthesis & Building Blocks',
      'Lean 2D SVG Snapshots & Chunk Self-Healing',
    ],
  },
  {
    version: 'v1.30.0',
    date: '2026-12-20',
    timestamp: '2026-12-20 07:45 PST',
    releaseType: 'Minor',
    category: 'science',
    tag: {
      zh: '同口袋多配体 3D 实时叠加与药效团对齐、跨靶点多项目管线对比矩阵、企业级自定义 TPP 规则引擎与可复现清单同步、湿实验 ELN 电子实验记录本与干湿闭环台账',
      ja: '同一ポケット多配体 3D リアルタイム重ね合わせ＆ファーマコフォア整列、クロス標的ポートフォリオ比較マトリクス、カスタム TPP ルールエンジン＆再現性マニフェスト同期、ウェット実験 ELN 台帳＆QSAR 還流閉ループ',
      en: 'Multi-Ligand 3D Co-Pose & Pharmacophore Alignment, Cross-Target Portfolio Head-to-Head Matrix, Custom Corporate TPP Rule Engine + Manifest Sync, and Structured ELN Wet-Lab Ledger & QSAR Feedback Loop',
    },
    summary: {
      zh: '面向创新药立项委员会、计算化学与湿实验协同闭环，上线四大高阶能力：1）同口袋多配体 3D 实时叠加与药效团特征对齐——在 3D 对接引擎中支持同口袋同时叠加最多 3 个候选分子（主配体 + 2 个对比配体，蓝/琥珀/翠绿分层渲染），自动析出共享核心锚定残基与差异化亚口袋残基，并输出 HBD/HBA/芳环/疏水药效团跨度、重叠度、RMSD 与 ΔΔG 对齐矩阵；2）跨靶点多项目管线对比矩阵——在研究历史与管线视图支持勾选 2–4 个活跃/归档/标杆靶点项目并排横向比选先导 MPO、对接亲和力、水溶/毒性、FTO 风险、湿实验预算与立项决议，支持规范化 CSV 一键导出；3）自定义 TPP 成药标准与可持久化 MPO 权重引擎——内置口服 FIC、CNS 透脑 BIC、肿瘤共价与 bRo5/PROTAC 四套企业级标准并支持自定义阈值（MW/cLogP/LogS/TPSA/Tox21/SA）与 MPO 权重本地持久化，实时标记违规项并自动将所选 TPP 标准版本盖章写入「可复现清单」与官方 PNG/JSON 导出包；4）湿实验 ELN 电子实验记录本与干湿闭环台账——支持从全自动结题 GO 卡片或先导分子一键生成带规范批次号（WC-YYYY-TARGET-B01）的 ELN 记录，包含 50 mg 合成核验清单、Tier-1 酶学/水溶/HLM/hERG 实测录入、阴阳对照 Z′-factor 质控（≥0.50 PASS），并支持一键「同步回流 QSAR 重校准」打通干湿数据闭环。',
      ja: '創薬ポートフォリオ意思決定とドライ／ウェット閉ループを強化する 4 大機能を実装：1）同一結合ポケット内での最大 3 配体 3D 重ね合わせとファーマコフォア整列表（共有アンカー残基・差分サブポケット・ΔΔG・RMSD）；2）2〜4 個の標的プロジェクトを横並び比較して立項優先度と予算を評価するクロス標的ポートフォリオ比較マトリクス（CSV 出力対応）；3）経口 FIC / CNS BIC / 共有結合腫瘍 / bRo5 PROTAC の 4 種プリセットとカスタム閾値・MPO 重みを永続化し、再現性マニフェストへ自動刻印する TPP ルールエンジン；4）GO 判定カードやリード分子からバッチ番号付き ELN 記録を起票し、50 mg 合成チェック・Tier-1 実測・Z′-factor 品質管理を経てワンクリックでベイズ QSAR 較正へ還流するウェット実験台帳。',
      en: 'Delivers four enterprise discovery, portfolio decision, and dry-wet closure capabilities: (1) Multi-Ligand 3D Co-Pose & Pharmacophore Alignment — superimpose up to 3 candidates simultaneously inside the same Three.js binding pocket (distinct Cyan/Amber/Emerald conformers) with consensus vs divergent anchor residues, HBD/HBA/Aromatic/Hydrophobic feature counts, 3D overlap %, RMSD, and ΔΔG comparison; (2) Cross-Target Portfolio Head-to-Head Matrix — compare 2–4 active, archived, or benchmark target programs side by side across Lead MPO, docking ΔG, LogS/Tox21, FTO risk, wet-lab budget/cycle, and Go/No-Go priority with safe CSV export; (3) Custom Corporate TPP Rule Engine — switch across 4 built-in profiles (Oral FIC, CNS BIC, Covalent Oncology, bRo5/PROTAC) or persist custom thresholds & MPO weights in localStorage, flagging live rule violations and stamping the active TPP profile version onto the Reproducibility Manifest & official PNG/JSON bundles; (4) Structured ELN Experiment Ledger & Wet-Lab Closure Loop — 1-click ELN batch creation (WC-YYYY-TARGET-B01) from post-GO cards or active leads with interactive 50 mg synthesis checklists, Tier-1 IC50/LogS/HLM/hERG pass/fail gates, Z′-factor QC (>=0.50), CSV export, and 1-click sync straight back into Bayesian QSAR recalibration.',
    },
    highlights: {
      zh: [
        '同口袋多配体 3D 实时叠加：最多 3 配体同场景蓝/琥珀/翠绿叠加，自动析出共享锚定残基、药效团跨度与 ΔΔG 对齐矩阵。',
        '跨靶点多项目管线对比矩阵：勾选 2–4 个活跃/归档项目横向对比 MPO、FTO、周期与预算，一键导出立项比选 CSV。',
        '企业级自定义 TPP 规则引擎：4 套内置成药标准 + 自定义阈值/权重持久化，违规实时告警并自动写入可复现清单与官方导出件。',
        '湿实验 ELN 电子实验记录本：结题 GO 一键立项批次号、50 mg 合成清单、Tier-1 实测与 Z′-factor 质控，一键回流 QSAR 重校准。',
      ],
      ja: [
        '多配体 3D 重ね合わせ：最大 3 配体の同時 3D 表示と共有アンカー残基・ファーマコフォア整列マトリクス。',
        'クロス標的ポートフォリオ比較：2〜4 標的の優先度・FTO・予算を並列評価し CSV 一括出力。',
        'カスタム TPP ルールエンジン：4 プリセット＋独自閾値/重みを永続化し再現性マニフェストへ自動同期。',
        'ウェット実験 ELN 台帳：バッチ起票・合成チェック・Z′-factor 質控から QSAR 較正へのワンクリック還流。',
      ],
      en: [
        'Multi-Ligand 3D Co-Pose: Superimpose up to 3 ligands in one Three.js pocket with consensus residues, pharmacophore alignment & ΔΔG table.',
        'Cross-Target Portfolio Matrix: Compare 2–4 target programs side by side on priority score, FTO tier, budget & timeline with CSV export.',
        'Custom Corporate TPP Rule Engine: 4 built-in presets + persistent custom thresholds/weights stamped into the Reproducibility Manifest.',
        'Structured ELN Wet-Lab Ledger: 1-click batch creation, 50 mg synthesis checklist, Tier-1 assay & Z′-factor QC, and 1-click QSAR feedback sync.',
      ],
    },
    changes: [
      {
        kind: 'added',
        module: '3D Molecular Docking',
        text: {
          zh: '上线同口袋多配体 3D 实时叠加（支持主配体 + 最多 2 个候选配体分层着色叠加）与药效团特征对齐矩阵，自动汇总共享核心残基与差异化亚口袋接触。',
          ja: '同一ポケット内での最大 3 配体 3D 重ね合わせ表示とファーマコフォア整列・共有/差分残基パネルを追加。',
          en: 'Added up-to-3-ligand live Three.js pocket superimposition with consensus/divergent anchor residues and pharmacophore alignment matrix.',
        },
      },
      {
        kind: 'added',
        module: 'Portfolio Governance',
        text: {
          zh: '在研究历史与管线视图新增「跨靶点多项目管线对比矩阵」，支持 2–4 个活跃/归档项目横向优先级评分与防注入安全 CSV 导出。',
          ja: '履歴・ポートフォリオ画面に 2〜4 標的プロジェクトを並列評価する比較マトリクスと安全 CSV 出力を追加。',
          en: 'Added Cross-Target Portfolio Head-to-Head Matrix in History to benchmark 2–4 active/archived programs with formula-safe CSV export.',
        },
      },
      {
        kind: 'added',
        module: 'TPP Rule Engine',
        text: {
          zh: '新增自定义项目成药标准与可持久化 MPO 权重引擎（4 套内置模板 + 自定义规则编辑），并在可复现清单与官方 PNG/JSON 导出件中自动记录生效标准版本。',
          ja: '4 種プリセット＋カスタム閾値/重み永続化対応の TPP ルールエンジンを追加し、再現性マニフェストおよび公式 PNG/JSON 出力へ自動連携。',
          en: 'Added persistent Corporate TPP Rule Profile & MPO weight engine (4 presets + custom editor) synced into Reproducibility Manifest & official exports.',
        },
      },
      {
        kind: 'added',
        module: 'ELN Wet-Lab Closure',
        text: {
          zh: '新增结构化湿实验 ELN 电子实验记录本（批次号自动生成、50 mg 合成核验、Tier-1 指标自动判 PASS/FAIL、Z′-factor≥0.50 质控）及一键回流贝叶斯 QSAR 重校准。',
          ja: '構造化ウェット実験 ELN 台帳（バッチ採番・合成チェック・Tier-1 判定・Z′-factor 質控）とワンクリック QSAR 還流同期を追加。',
          en: 'Added Structured ELN Experiment Ledger (auto batch IDs, synthesis checklist, Tier-1 pass/fail gates, Z′-factor QC) with 1-click Bayesian QSAR sync.',
        },
      },
    ],
    modules: ['3D Docking', 'Portfolio', 'TPP Rules', 'ELN Ledger', 'Reproducibility'],
  },
  {
    version: 'v1.29.0',
    date: '2026-12-20',
    timestamp: '2026-12-20 06:58 PST',
    releaseType: 'Minor',
    category: 'platform',
    tag: {
      zh: '稳定性加固与一键会话重置、默认精简防膨胀与自动归档、排序一致性面板、弱成药降级、FTO 非新颖性免责与 Markush 检索书、湿实验闭环设计卡、手性/SA 拆解与可复现清单导出',
      ja: 'チャンク自動リトライ＆ステージリセット、軽量サマリー標準化＆自動アーカイブ、順位整合性パネル、低ドラッガビリティ代替提案、FTO 免責＆Markush 調査依頼書、ウェット実験設計カード、キラル/SA 分解＆再現性マニフェスト出力',
      en: 'Chunk Auto-Retry & Stage Resets, Default Concise View & Auto-Archive, Ranking Consistency Panel, Weak-Druggability Pivot, FTO Non-Novelty Disclaimer & Markush Brief, Post-GO Wet-Lab Design Card, Chirality/SA Breakdown & Reproducibility Bundle Export',
    },
    summary: {
      zh: '围绕实测工程痛点、药物发现功能缺口与科研可信度三大维度完成 14 项系统性升级：一、工程稳定性与体验修复——为全部异步页面接入 3 次指数退避 chunk 重试与内联无刷新降级恢复；为全自动探索各阶段提供一键重置/新建会话；预测看板与探索深层模块默认开启精简摘要视图大幅压缩 DOM 体积；默认开启研究完成自动归档避免历史丢失；上线本地即时官方 PNG/PDF/JSON 研究包导出消除长页截图超时。二、核心功能补齐——新增「排序一致性面板」并排对比纯理化排序、机制校正排序与已知临床结局并标出 Piragliatin/Dorzagliatin 等倒挂分子；为 TCF7L2、SLC30A8 等强遗传弱成药靶点提供降级模态建议；在 FTO 模块加入非专利新颖性法律免责与一键生成 Markush 检索需求书；在结题 GO 后自动生成含 50 mg 合成路线、核心检测与阴阳对照的「湿实验设计建议卡」；为 de novo 分子补齐手性构型、逆合成断键与 SA 分数拆解；在药化 AI 副驾驶新增「跨方向机制一致性校验」。三、科研可信度增强——全面挂载含平台/模型版本、输入指纹与时间戳的「可复现清单」、关键预测可信度/MD 精修警示标签，以及 `{日期}_{靶点}_{阶段}` 规范化一键打包命名。',
      ja: '実運用で特定された 14 項目の安定性・機能・信頼性課題を包括的に改善：1）動的チャンク読込の自動リトライ＋インライン復旧、各ステージのワンクリックリセット、デフォルト軽量サマリー表示による DOM 肥大化抑制、自動アーカイブ標準有効化、即時公式 PNG/PDF/JSON 出力；2）純物性順位・MoA 較正順位・既知臨床転帰を並列表示する順位整合性パネル、TCF7L2/SLC30A8 等への低ドラッガビリティ代替モダリティ提案、FTO 非新規性免責＋Markush 調査依頼書生成、GO 判定後のウェット実験設計カード（合成・主要アッセイ・陽性/陰性対照）、de novo 分子のキラル・SA 分解、Copilot クロス標的整合性監査；3）プラットフォーム/モデル版・入力指紋・タイムスタンプ付き再現性マニフェスト、信頼度/MD 精修ラベル、`{日付}_{標的}_{段階}` 統一ファイル名エクスポートを実装しました。',
      en: 'Delivers 14 reliability, workflow, and scientific credibility upgrades validated against real-world testing: (1) Engineering Stability — 3-attempt chunk auto-retry with inline recovery, per-stage & full-flow session resets without page reloads, concise-by-default DOM summary mode, default-ON auto-archiving, and instant official PNG/PDF/JSON bundle exports eliminating screenshot timeouts; (2) Functional Completeness — side-by-side Ranking Consistency Panel (Pure PhysChem vs MoA-Calibrated vs Clinical Outcomes highlighting Piragliatin/Dorzagliatin inversions), weak-druggability pivot guidance for genetic targets like TCF7L2/SLC30A8, FTO non-novelty legal disclaimer + 1-click Markush Search Brief (.md), post-GO Wet-Lab Experiment Design Card (synthesis route, critical assays, positive/negative controls), de novo chirality/stereochemistry + SA score breakdown + retrosynthesis disconnection, and MedChem Copilot Cross-Target Mechanism Consistency Audit; (3) Credibility — Reproducibility Manifest (platform/model versions, input fingerprint, UTC timestamp), AF3 ipTM / Vina 100 ns MD confidence badges, and standardized `{Date}_{Target}_{Stage}` package naming.',
    },
    highlights: {
      zh: [
        '稳定性与操作效率：chunk 自动重试与内联降级恢复、全流程/分阶段一键重置、默认精简摘要防 DOM 膨胀、默认开启自动归档、即时官方 PNG/PDF/JSON 研究包一键导出。',
        '排序一致性与弱成药降级：三列并排对比纯理化/机制校正/临床结局并高亮倒挂分子；为 TCF7L2、SLC30A8 等弱成药靶点输出 PROTAC/核酸/下游替代降级方案。',
        'IP 边界、湿实验闭环与手性拆解：FTO 非专利新颖性免责 + Markush 检索需求书；结题 GO 湿实验设计建议卡（路线/关键实验/阴阳对照）；de novo 手性构型与 SA 分数拆解。',
        '跨方向校验与可复现清单：药化 AI 副驾驶一键跨靶点机制一致性校验，全局挂载可复现清单、AF3 ipTM / Vina MD 精修可信度标签及 `{日期}_{靶点}_{阶段}` 规范打包命名。',
      ],
      ja: [
        '安定性強化：チャンク自動リトライ、ステージ別リセット、軽量サマリー標準化、自動アーカイブ、即時公式 PNG/PDF/JSON 出力。',
        '順位整合性＆低ドラッガビリティ対応：純物性／MoA／臨床転帰の並列対比、TCF7L2・SLC30A8 向けモダリティ転換助言。',
        'IP 境界・ウェット実験設計・キラル分解：FTO 免責＆Markush 依頼書、GO 後実験設計カード（陽陰対照付）、de novo キラル＆SA 内訳。',
        'クロス標的監査＆再現性：Copilot 整合性チェック、再現性マニフェスト、AF3 ipTM / Vina MD 信頼ラベル、`{日付}_{標的}_{段階}` 統一出力。',
      ],
      en: [
        'Stability & Ergonomics: 3x chunk auto-retry + inline recovery, stage-level resets, default concise summary view, default-ON auto-archive, and instant official PNG/PDF/JSON export.',
        'Ranking Consistency & Druggability Pivot: Pure PhysChem vs MoA vs Clinical Outcome panel flagging inverted drugs, plus modality pivot guidance for TCF7L2/SLC30A8.',
        'IP Guardrails, Wet-Lab Closure & Chirality: FTO non-novelty disclaimer + Markush Brief (.md), post-GO Wet-Lab Design Card with controls, and de novo chirality + SA breakdown.',
        'Consistency Audit & Reproducibility: 1-click Copilot cross-target endpoint audit, Reproducibility Manifest, AF3 ipTM / Vina MD confidence badges, and `{Date}_{Target}_{Stage}` naming.',
      ],
    },
    changes: [
      {
        kind: 'enhanced',
        module: 'Reliability & Session UX',
        text: {
          zh: '上线异步 chunk 3 次自动重试与内联降级恢复、全流程/单阶段一键重置、默认精简摘要视图、默认开启自动归档与本地毫秒级官方 PNG/PDF/JSON 导出。',
          ja: '動的チャンク 3 回自動リトライ、ステージ別リセット、標準軽量表示、自動アーカイブ標準化、即時公式 PNG/PDF/JSON 出力を実装。',
          en: 'Added 3x dynamic chunk auto-retry with inline recovery, stage/full resets, concise-by-default DOM mode, default-ON auto-archive, and instant official PNG/PDF/JSON export.',
        },
      },
      {
        kind: 'added',
        module: 'Ranking Consistency & Druggability',
        text: {
          zh: '新增「排序一致性面板」可视化佐证 Piragliatin/Dorzagliatin 排序倒挂，并为 TCF7L2、SLC30A8 等强遗传弱成药靶点提供降级模态与替代策略卡片。',
          ja: '順位整合性パネルで順位逆転分子を可視化し、TCF7L2/SLC30A8 等の低ドラッガビリティ標的に対する代替戦略カードを追加。',
          en: 'Added Ranking Consistency Panel highlighting Piragliatin/Dorzagliatin rank inversions and weak-druggability modality pivot cards for TCF7L2/SLC30A8.',
        },
      },
      {
        kind: 'added',
        module: 'FTO Markush, Wet-Lab & Chirality',
        text: {
          zh: '新增 FTO 非专利新颖性免责声明与 Markush 检索需求书生成、结题 GO 湿实验设计建议卡（含合成路线、核心检测与阴阳对照）及 de novo 手性构型与 SA 拆解。',
          ja: 'FTO 非新規性免責＋Markush 調査依頼書、GO 後ウェット実験設計カード（陽陰対照付）、de novo キラル構成・SA 内訳を追加。',
          en: 'Added FTO non-novelty legal disclaimer + Markush Search Brief generator, post-GO Wet-Lab Experiment Design Card with positive/negative controls, and de novo chirality/SA breakdown.',
        },
      },
      {
        kind: 'added',
        module: 'Copilot Audit & Reproducibility',
        text: {
          zh: '在药化 AI 副驾驶新增跨方向机制终点一致性校验，全面接入可复现清单（版本/模型/指纹/时间戳）、AF3 ipTM / Vina MD 精修可信度标签与规范化导出命名。',
          ja: 'Copilot にクロス標的整合性監査を追加し、再現性マニフェスト、AF3 ipTM/Vina MD 信頼ラベル、`{日付}_{標的}_{段階}` 統一出力を統合。',
          en: 'Added Copilot Cross-Target Mechanism Consistency Audit, Reproducibility Manifests, AF3 ipTM / Vina MD confidence badges, and `{Date}_{Target}_{Stage}` standardized export naming.',
        },
      },
    ],
    modules: [
      'Chunk Retry & Stage Reset',
      'Ranking Consistency Panel',
      'FTO Markush & Wet-Lab Card',
      'Reproducibility & Audit',
    ],
  },
  {
    version: 'v1.28.0',
    date: '2026-12-19',
    timestamp: '2026-12-19 02:15 PST',
    releaseType: 'Minor',
    category: 'science',
    tag: {
      zh: '湿实验批量回灌与 QSAR 重校准、实时 RCSB PDB/本地结构 3D 加载与高清快照、可视化多步逆合成树与 CRO/DMTA 一键下单、看板去重星标与 60 秒引导导览',
      ja: 'ウェット実験バッチ較正＆QSAR 再学習ループ、ライブ RCSB PDB／ローカル PDB・SDF 読込＆3D PNG 出力、対話型多段階逆合成ツリー＆CRO/DMTA 連携、予測ボード整理・ピン留め＆60 秒ガイドツアー',
      en: 'Wet-Lab Assay Batch Import & QSAR Self-Calibration, Live RCSB PDB & Local .pdb/.sdf 3D Overlay + PNG Export, Interactive Retrosynthesis Tree & CRO/DMTA Sync, Dashboard Declutter & 60s Guided Tour',
    },
    summary: {
      zh: '正式推出四项闭环转化与科研体验升级：1）上线「湿实验数据批量回灌与 QSAR 自适应重校准」引擎，支持粘贴/导入 CRO 实测 CSV/TSV（Measured LogS、IC50、CLint、hERG），实时绘制 Pred-vs-Obs ±0.5 log 回归散点图与 R² / RMSE / MAE / Mean Bias / Spearman ρ 指标，一键对全候选池执行系统偏差重校准并输出校准前后重排位表；2）在 3D 分子对接页新增任意 4 字符 RCSB PDB ID 实时拉取与本地 .pdb/.sdf 文件上传，支持上传双配体琥珀色同框叠加对比，以及 1 键高清 PNG 3D 渲染快照导出；3）在分子浏览器上线「可视化多步逆合成断键树与砌块成本/CRO 下单」工作台，针对任意 SMILES 自动生成 3 条优选路线（高收率汇聚、低成本放大、绿色溶剂 LSF），展示逐步试剂/溶剂/收率与商业砌块估价/货期，支持一键导出公式安全型 CRO 采购 CSV 或直接推送至 DMTA 看板 MAKE 列；4）对预测结果看板进行深度减负去重（移除冗余旧版帕累托卡片，统一归口至帕累托+MMP 引擎），新增可持久化自定义星标模块栏「我的置顶看板」与「仅看置顶」模式，并在顶栏与工作台入口上线非阻塞 5 步 60 秒全链路新手导览。',
      ja: '創薬の実務ループと操作性を高める 4 大アップデートを実装：1）CRO 実測 CSV/TSV を一括取込し Pred-vs-Obs ±0.5 log 散布図と R²/RMSE/Spearman ρ を算出・全候補の系統バイアスを 1 クリック再較正するウェット実験較正ループ；2）任意 4 文字 RCSB PDB ID のリアルタイム取得、ローカル .pdb/.sdf アップロードによる 3D デュアルリガンド重ね合わせ表示、3D PNG スナップショット出力；3）任意 SMILES から 3 ルート（高収率収束・低コストスケールアップ・グリーン LSF）を自動設計し試薬・市販ビルディングブロック価格/納期・CRO 発注 CSV 出力・DMTA 看板 MAKE 列への 1 クリック送信を行う対話型逆合成ツリー；4）予測ダッシュボードの重複カード整理、永続化ピン留めモジュールデッキ、および 5 ステップ 60 秒インタラクティブ導線ツアーを追加しました。',
      en: 'Delivers 4 high-impact translational and UX upgrades: (1) Wet-Lab Assay Batch Import & QSAR Self-Calibration Loop accepting CRO CSV/TSV assay results (LogS, IC50, CLint, hERG) with interactive Pred-vs-Obs ±0.5 log parity SVG, live R²/RMSE/MAE/Mean Bias/Spearman ρ metrics, and 1-click full-pool bias recalibration with rank-shift audit; (2) Live 4-char RCSB PDB ID fetcher, local .pdb/.sdf file upload with amber dual-ligand 3D overlay rendering, and 1-click high-res 3D PNG snapshot export; (3) Interactive Multi-Step Retrosynthesis Disconnection Tree generating 3 ranked synthesis routes (Convergent High-Yield, Low-Cost Scale-Up, Green-Solvent LSF) with step reagents/yields, commercial building-block cost & lead time, CRO order CSV export, and 1-click push to the DMTA Kanban MAKE column; (4) Prediction Dashboard declutter removing the redundant legacy Pareto card, persistent star-pinned "My Pinned Deck" with Focus-Pinned toggle, and a non-blocking 5-step 60-second Guided Discovery Tour.',
    },
    highlights: {
      zh: [
        '湿实验批量回灌与 QSAR 重校准闭环：支持 CRO 实测 CSV/TSV 一键导入，交互式 Pred-vs-Obs 回归散点图（含 ±0.5 log 置信带）与 R²/RMSE/Spearman ρ 实时计算，一键全池重校准并持久化实测记录。',
        '实时 RCSB PDB 拉取、本地 .pdb/.sdf 上传与 3D 高清 PNG 快照：输入任意 4 位 PDB ID（如 1M17、4HJO）即可真实拉取蛋白骨架，支持上传本地 .pdb/.sdf 双配体同框比对与 1 键导出 3D 高清图。',
        '可视化多步逆合成断键树与 CRO/DMTA 同步：自动规划 3 条合成路线及逐步断键策略、商业砌块成本与货期，支持公式安全型 CRO CSV 采购单导出及 1 键推送至 DMTA 看板 MAKE 列。',
        '预测看板减负、自定义星标置顶与 60 秒引导导览：移除重复旧帕累托卡，上线可持久化的「我的置顶看板」星标系统与跨页联动的 5 步 60 秒新手导览。',
      ],
      ja: [
        'ウェット実験バッチ取込＆QSAR 再較正：Pred-vs-Obs ±0.5 log 散布図・R²/RMSE/Spearman ρ 算出と全候補バイアス再較正。',
        'ライブ RCSB PDB 取得＆ローカル .pdb/.sdf 3D 重ね合わせ表示＋高解像度 PNG スナップショット出力。',
        '対話型多段階逆合成ツリー：3 ルート比較・ビルディングブロック価格/納期・CRO CSV 出力・DMTA MAKE 列へ即時登録。',
        '予測ボードの重複整理・星ピン留めデッキ・5 ステップ 60 秒インタラクティブツアー。',
      ],
      en: [
        'Wet-Lab Batch Import & QSAR Self-Calibration: CRO CSV/TSV importer, Pred-vs-Obs ±0.5 log parity scatter plot, R²/RMSE/Spearman ρ metrics, and 1-click full-pool recalibration.',
        'Live RCSB PDB Fetch, Local .pdb/.sdf Upload & 3D PNG Snapshot: fetch any 4-char PDB ID live, upload local structures for amber dual-ligand 3D overlay, and export publication PNGs.',
        'Interactive Retrosynthesis Disconnection Tree & CRO Sync: 3 ranked synthesis routes with step conditions, building-block cost/lead-time, CRO CSV export, and 1-click push to DMTA MAKE.',
        'Dashboard Declutter, Star-Pinned Deck & 60s Guided Tour: removed redundant legacy Pareto card, added persistent pinned-module focus mode, and added a 5-step cross-tab tour.',
      ],
    },
    changes: [
      {
        kind: 'added',
        module: 'Wet-Lab Batch Calibration',
        text: {
          zh: '新增 CRO 湿实验 CSV/TSV 批量解析引擎、Pred-vs-Obs SVG 散点图（±0.5 log 误差带）、R²/RMSE/MAE/Spearman ρ 统计与全候选池偏置重校准重排位闭环。',
          ja: 'CRO 実測 CSV/TSV バッチ解析、Pred-vs-Obs SVG（±0.5 log 帯）、R²/RMSE/Spearman ρ 算出、全候補バイアス再較正を追加。',
          en: 'Added CRO wet-lab CSV/TSV batch parser, Pred-vs-Obs SVG parity plot (±0.5 log band), R²/RMSE/MAE/Spearman ρ metrics, and 1-click full-pool recalibration.',
        },
      },
      {
        kind: 'added',
        module: '3D Structural Docking',
        text: {
          zh: '支持输入任意 4 字符 RCSB PDB ID 实时拉取晶体骨架、本地上传 .pdb/.sdf（琥珀色双配体叠加）及 1 键导出高清 3D PNG 快照。',
          ja: '任意 4 文字 RCSB PDB ID ライブ取得、ローカル .pdb/.sdf アップロード（アンバー色デュアルリガンド重ね合わせ）、3D PNG 出力を追加。',
          en: 'Added live 4-char RCSB PDB ID fetch, local .pdb/.sdf structure upload (amber dual-ligand 3D overlay), and 1-click 3D PNG snapshot export.',
        },
      },
      {
        kind: 'added',
        module: 'Retrosynthesis & CRO',
        text: {
          zh: '新增多步逆合成断键树引擎与交互视图，对比 3 条合成路线与商业砌块估价，支持 CRO 采购 CSV 下载并一键写入 DMTA 看板 MAKE 列。',
          ja: '3 ルート比較と市販試薬コスト見積を備えた多段階逆合成ツリーを追加し、CRO CSV 出力と DMTA MAKE 列への即時登録に対応。',
          en: 'Added multi-step retrosynthesis disconnection tree comparing 3 ranked routes with commercial building-block pricing, CRO CSV export, and 1-click DMTA MAKE sync.',
        },
      },
      {
        kind: 'enhanced',
        module: 'Dashboard UX & Onboarding',
        text: {
          zh: '移除预测页冗余旧帕累托卡片，新增可持久化星标置顶模块栏与「仅看置顶」模式，并在顶栏和工作台上线 5 步 60 秒互动导览。',
          ja: '予測ボードの重複パレートカードを撤去し、永続ピン留めバーと 5 ステップ 60 秒ガイドツアーを実装。',
          en: 'Deduplicated the legacy Pareto card, added persistent star-pinned dashboard deck with Focus-Pinned mode, and launched a 5-step 60-second Guided Discovery Tour.',
        },
      },
    ],
    modules: [
      'Wet-Lab Batch Calibration',
      'Live RCSB PDB & 3D PNG',
      'Retrosynthesis Tree & CRO',
      'Pinned Deck & 60s Tour',
    ],
  },
  {
    version: 'v1.27.0',
    date: '2026-12-19',
    timestamp: '2026-12-19 01:15 PST',
    releaseType: 'Minor',
    category: 'science',
    tag: {
      zh: '药化 AI 副驾驶与工作流自动化、多目标帕累托前沿与 MMP ΔΔG 引擎、多角色协作批注与 DMTA 云看板、真实化学库脱盐清洗与实时 ChEMBL/PubChem 查新',
      ja: '創薬化学 AI コパイロット＆コマンド自動実行、多目的パレート最適＆MMP ΔΔG 解析、多職種レビュー＆DMTA クラウド看板、化学ライブラリ脱塩・PAINS クレンジング＆リアルタイム ChEMBL/PubChem 類似検索',
      en: 'MedChem AI Copilot & Action Executor, Multi-Objective Pareto Frontier & MMP ΔΔG Engine, Collaborative DMTA Kanban & Comments (Firestore), Batch SMILES Library Sanitizer & Live ChEMBL/PubChem FTO Lookup',
    },
    summary: {
      zh: '重磅推出四大药物研发智能化与工程化能力升级：1）新增药化 AI 副驾驶（MedChem AI Copilot）侧边抽屉，支持中文/英文自然语言一键下发并真实执行多维筛选、Top 分子横向雷达对比、靶点切换、3D 对接、2D 画板改构、帕累托分析、脱盐清洗与 5 页汇报 Deck 等指令（支持本地毫秒级指令解析 + 服务端 Gemini Interactions API 深度药化推演）；2）在预测看板上线交互式多目标帕累托前沿散点图（自由切换 MoA/ΔG/LogS/Tox21/MPO/QED 坐标轴与 Front 1/2/3 分级）与匹配分子对（MMP / FEP-Proxy ΔΔG）量化表，支持一键将优势基团转化嫁接到头号先导分子并导入候选池重评；3）在研究历史页上线 Firestore 云端同步的多角色分子协作批注与 DMTA（Design → Make → Test → Analyze）四阶段研发看板，严格实施八大支柱安全规则并支持管理员全局团队视角；4）上线真实化学库批量清洗标准化管线（自动脱盐/去溶剂、规范去重、12 类 PAINS/Brenk 警示检测与清洗前后对比报告）以及分子浏览器实时 ChEMBL / PubChem 相似结构与 FTO 新颖性查新卡片。',
      ja: '創薬ワークフローを加速する 4 大アップグレードを実装：1）自然言語コマンドで多軸フィルタ・レーダー比較・標的切替・3D ドッキング・2D スケッチャー等を即時実行できる創薬化学 AI コパイロット（ローカル即時実行＋サーバー側 Gemini Interactions API 推論）；2）任意 2 軸の多目的パレート最適フロントと MMP（FEP-Proxy ΔΔG）解析・優勢置換基のワンクリック導入；3）Firestore 同期対応の DMTA（Design/Make/Test/Analyze）看板と職種別レビューコメント（8 原則セキュリティルール適用）；4）バッチ SMILES 脱塩・重複除去・12 種 PAINS/Brenk 警告フィルタと、ライブ ChEMBL / PubChem 類似構造・FTO 検索を搭載しました。',
      en: 'Ships 4 major medicinal-chemistry & collaborative workflow upgrades: (1) MedChem AI Copilot drawer executing natural-language commands (multi-axis filters, side-by-side compare, target switching, 3D docking, 2D sketcher, Pareto/MMP, sanitizer, boardroom deck) via both instant deterministic execution and server-side Gemini Interactions API; (2) Interactive 2D Multi-Objective Pareto Frontier (selectable MoA/ΔG/LogS/Tox21/MPO/QED axes, Front 1/2/3 ranking) and Matched Molecular Pair (MMP / FEP-Proxy ΔΔG) table with 1-click winning R-group grafting onto the lead molecule; (3) Firestore-synced Collaborative Molecule Tags, Role-Tagged Review Comments (MedChem/DMPK/Tox/Biology/Admin), and 4-stage DMTA Kanban hardened with Eight-Pillars security rules; (4) Batch SMILES Library Sanitizer (salt/solvent stripping, deduplication, 12 PAINS/Brenk structural alerts) plus Live ChEMBL / PubChem Structural Similarity & FTO Lookup.',
    },
    highlights: {
      zh: [
        '药化 AI 副驾驶与工作流指令自动化：顶部及工作台一键唤出侧边抽屉，支持自然语言直接操作多维漏斗筛选、多分子雷达对比、切换靶点、跳转 3D 对接/2D 画板/帕累托/DMTA 看板与 5 页汇报 Deck；提供「本地即时执行」与「Gemini AI 深度推演」双模式。',
        '多目标帕累托前沿与匹配分子对（MMP / ΔΔG）量化引擎：自由切换 6 大药化指标双轴散点图，自动识别 Front 1 帕累托最优前沿；自动挖掘候选池中相似分子对的基团转化与 FEP-Proxy ΔΔG 结合能变化，点击「+基团」即可将该优势转化嫁接到头号先导并一键入池。',
        '多角色协作批注、状态标签与 DMTA 研发看板（Firestore 云同步）：按 Design / Make / Test / Analyze 四列管理候选分子流转与 LEAD/BACKUP/SYNTHESIZE/REJECTED 状态标签，支持药化/DMPK/毒理/生物学分角色时间戳批注与管理员全局视角，并同步部署最新 Firestore 安全规则。',
        '真实化学库批量清洗标准化管线 & 实时 ChEMBL/PubChem 查新：粘贴含 .Cl/.TFA/.[Na+] 盐、重复结构或 PAINS/Brenk 反应基团的原始库，自动脱盐去重并输出清洗前后统计报告后一键入池；分子浏览器新增实时 ChEMBL / PubChem 相似结构与最高临床阶段 FTO 查新。',
      ],
      ja: [
        '創薬化学 AI コパイロット：自然言語からフィルタ・比較・標的切替・3D/2D・パレート・看板・クレンジングを直接実行（即時エンジン＋Gemini Interactions API）。',
        '多目的パレート最適フロント＆MMP ΔΔG 解析：6 指標から 2 軸選択し Front 1/2/3 を可視化、優勢 R 基を先導分子へワンクリック適用。',
        'DMTA 4 段階看板＆職種別コメント（Firestore クラウド同期）：LEAD/BACKUP 等のステータス管理と MedChem/DMPK/Tox レビューを厳格なルール下で同期。',
        'バッチ SMILES 脱塩・重複除去・PAINS/Brenk クレンジングと、ライブ ChEMBL / PubChem 類似構造・FTO 照会を追加。',
      ],
      en: [
        'MedChem AI Copilot & Action Executor: collapsible drawer translating natural-language queries into live workspace actions (multi-axis filtering, radar compare, target switching, 3D docking, 2D sketcher, Pareto/MMP, sanitizer, boardroom deck) with Instant Local and Gemini Interactions API modes.',
        'Multi-Objective Pareto Frontier & MMP ΔΔG Analyzer: interactive 2D scatter plot across 6 selectable axes (MoA, ΔG, ESOL LogS, Safety, MPO, QED) with Front 1/2/3 classification and 1-click winning MMP R-group grafting onto the #1 lead.',
        'Collaborative DMTA Kanban & Threaded Comments (Firestore Sync): Design → Make → Test → Analyze board with molecule status tags, MedChem/DMPK/Tox/Biology/Admin comments, Admin cross-team scope, and freshly deployed Eight-Pillars Firestore rules.',
        'Batch SMILES Library Sanitizer & Live ChEMBL/PubChem FTO Lookup: automated salt/solvent stripping, canonical deduplication, 12 PAINS/Brenk structural alert checks with before/after report, plus real-time external analog similarity and clinical-phase novelty lookup.',
      ],
    },
    changes: [
      {
        kind: 'added',
        module: 'MedChem AI Copilot & Action Executor',
        text: {
          zh: '新增药化 AI 副驾驶侧边抽屉与 `/api/copilot/medchem`（Gemini Interactions API），支持自然语言解析并直接驱动工作台筛选、雷达对比与跨模块跳转。',
          ja: '創薬化学 AI コパイロットと `/api/copilot/medchem`（Gemini Interactions API）を追加し、自然言語によるワークスペース自動操作を実現。',
          en: 'Added MedChem AI Copilot drawer and server-side `/api/copilot/medchem` (Gemini Interactions API) executing live workspace filters, comparisons, and navigation actions.',
        },
      },
      {
        kind: 'added',
        module: 'Multi-Objective Pareto Frontier & MMP ΔΔG Analyzer',
        text: {
          zh: '新增 6 轴交互式帕累托前沿散点图（Front 1/2/3）与匹配分子对 MMP / FEP-Proxy ΔΔG 量化表，支持一键嫁接优势基团导入候选池。',
          ja: '6 軸パレート最適フロントと MMP / FEP-Proxy ΔΔG 解析テーブル、優勢置換基のワンクリック適用機能を追加。',
          en: 'Added interactive 6-axis Pareto Frontier scatter plot (Front 1/2/3) and Matched Molecular Pair (MMP / FEP-Proxy ΔΔG) table with 1-click lead analog grafting.',
        },
      },
      {
        kind: 'added',
        module: 'DMTA Collaboration Kanban & Firestore Security Rules',
        text: {
          zh: '新增 Firestore 云端同步的 `/moleculeAnnotations` 与 `/comments` DMTA 四阶段协作看板与角色批注线程，并升级部署八大支柱安全规则。',
          ja: 'Firestore 同期の `/moleculeAnnotations`・`/comments` DMTA 看板と職種別コメントを実装し、セキュリティルールをデプロイ。',
          en: 'Added Firestore-backed DMTA Kanban (`/moleculeAnnotations` + `/comments`) with role-tagged threads, Admin team view, and deployed Eight-Pillars security rules.',
        },
      },
      {
        kind: 'added',
        module: 'Batch SMILES Library Sanitizer & Live ChEMBL/PubChem Lookup',
        text: {
          zh: '新增批量化学库脱盐/去重/12 类 PAINS-Brenk 清洗弹窗与受白名单保护的 `/api/external/chembl-similarity` 实时相似结构查新卡片。',
          ja: 'バッチ SMILES 脱塩・重複除去・12 種 PAINS/Brenk 洗浄モーダルと `/api/external/chembl-similarity` リアルタイム類似検索カードを追加。',
          en: 'Added Batch SMILES Library Sanitizer modal (salt stripping, deduplication, 12 PAINS/Brenk alerts) and allowlisted `/api/external/chembl-similarity` live FTO lookup card.',
        },
      },
    ],
    modules: [
      'medchemCopilotEngine',
      'MedChemCopilotDrawer',
      'paretoMmpEngine',
      'ParetoMmpAnalyzerCard',
      'collaborationEngine',
      'collaborationService',
      'DmtaCollaborationKanbanCard',
      'librarySanitizerEngine',
      'LibrarySanitizerModal',
      'LiveSimilarityLookupCard',
    ],
  },
  {
    version: 'v1.26.0',
    date: '2026-12-18',
    timestamp: '2026-12-18 05:45 PST',
    releaseType: 'Minor',
    category: 'science',
    tag: {
      zh: '历史版本 · 交互式 2D 分子画板与实时雷达、任意新靶点一键建项与真实 PDB/AlphaFold 3D 骨架、多条件组合漏斗与多分子横向雷达对比、精简/专家视图切换与 5 页立项汇报 Deck',
      ja: '最新 · インタラクティブ 2D 分子スケッチャー＆リアルタイムレーダー、任意新規ターゲット作成＆実 PDB/AlphaFold 3D バックボーン、多軸フィルター＆多分子レーダー比較、精簡/エキスパート切替＆5 枚印刷対応ブリーフィング Deck',
      en: 'Latest · Interactive 2D Molecule Sketcher & Live Radar, Custom Target Onboarding & Real PDB/AlphaFold 3D Cα Backbone, Multi-Axis Funnel Filter & Side-by-Side Radar Compare, Concise/Expert View Mode & Printable 5-Slide Boardroom Deck',
    },
    summary: {
      zh: '全面升级药物化学家交互体验与多靶点扩展能力：新增交互式 2D 分子结构微调画板，支持点击原子替换元素、挂载 10 种常用药化 R 基团（-F / -CF3 / -OH / -OMe / -COOH / 吗啉 / 吡唑等）、撤销重做及实时靶点机制雷达打分与一键入池；支持任意新靶点（如 TYK2 / GLP-1R / KRAS G12D 等）一键拉取 AlphaFold/PDB 元数据建项，并在 3D 对接视图中真实加载 RCSB PDB / AlphaFold Cα 主链骨架丝带；升级百级候选池多条件组合漏斗（MW / LogS / Tox21 / MoA / 药化规则）、筛选子集 Excel 导出与 2–5 分子并排雷达对比弹窗；新增精简核心 / 完整专家全局视图切换与 5 页打印就绪立项汇报 Deck（支持一键 PDF 打印与 Markdown 导出）。',
      ja: '創薬化学者の操作性と新規ターゲット拡張性を大幅強化：原子置換・10 種 R 基付加・Undo/Redo・リアルタイム 5 軸スコアレーダーを備えたインタラクティブ 2D 分子スケッチャーを実装；任意の UniProt/PDB から新規ターゲットを即時作成し、3D ドッキング画面に実 RCSB PDB／AlphaFold Cα 主鎖バックボーンを表示可能に；大規模候補プールの多軸ファネル絞り込み・抽出サブセット Excel 出力・2〜5 分子並列レーダー比較モーダルを追加；さらに精簡/エキスパート表示モード切替と印刷・PDF 対応の 5 スライド立項レポート Deck を搭載しました。',
      en: 'Elevates medicinal-chemistry interactivity and multi-target versatility: adds an Interactive 2D Molecule Sketcher with atom element swapping, 10 MedChem R-group attachments (-F, -CF3, -OH, -OMe, -COOH, morpholine, pyrazole, etc.), undo/redo, live target-aware 5-axis property radar, and 1-click pool import; adds Custom Target Onboarding with live AlphaFold/PDB metadata lookup and real RCSB PDB / AlphaFold 3D Cα backbone ribbons in Docking; upgrades large-pool triage with multi-axis funnel filters, filtered-subset Excel export, and a 2–5 molecule side-by-side radar comparison modal; and introduces Concise Executive vs Full Expert view density toggle plus a print-ready 5-slide Boardroom Deck.',
    },
    highlights: {
      zh: [
        '交互式 2D 分子结构微调画板与实时打分雷达：点击任意原子即可切换元素（C/N/O/F/Cl/S）、挂载 10 种药化 R 基团或删除末端原子，支持完整撤销/重做，右侧实时渲染 5 轴靶点机制雷达与综合分/MoA/LogS/Tox21/4mM 倍数差值，满意后一键加入候选池并联动全页重算。',
        '任意新靶点一键建项与真实 PDB / AlphaFold 3D Cα 主链加载：支持按基因名/UniProt/PDB 或常用预置（TYK2 / GLP-1R / KRAS G12D）自动推断靶点家族与口袋并持久化保存；服务端新增受严格白名单与载荷上限保护的 `/api/external/pdb-backbone` 通道，在 3D 对接场景真实渲染蛋白 Cα 主链丝带并支持一键显隐。',
        '百级候选池多条件组合漏斗筛选与多分子横向雷达对比：支持 MW、ESOL LogS、Tox21 风险、临床机制分及仅看通过药化规则/非临床否决组合过滤，支持 25/50/100 分页、仅导出筛选子集 Excel，以及勾选 2–5 个分子弹出 2D 结构并排 + 叠加雷达 + 指标优胜高亮对比矩阵。',
        '精简核心 / 完整专家视图切换与 5 页立项汇报 Deck：顶部一键在精简决策视图与全量专家分析视图间切换并持久化偏好；新增 5 页横版打印就绪（`print:break-after-page`）立项汇报 Deck（涵盖立项结论、靶点临床策略、Top 候选对比、3D 结合与合成路线、风险与下一步行动），支持一键打印 PDF 与 Markdown 导出。',
      ],
      ja: [
        'インタラクティブ 2D 分子スケッチャー＆リアルタイム 5 軸レーダー：原子クリックで元素切替・10 種 R 基付加・Undo/Redo を行い、MPO・MoA・ESOL・Tox21 の増減を即時確認して候補プールへ追加。',
        '任意新規ターゲット作成＆実 PDB/AlphaFold 3D バックボーン：遺伝子名・UniProt・PDB から新規ターゲットを作成・保存し、3D ドッキング画面で実 Cα リボン骨格を表示切替可能。',
        '多軸ファネル絞り込み・抽出サブセット Excel 出力・2〜5 分子並列レーダー比較モーダルを追加。',
        '精簡／エキスパート表示密度トグルと 5 スライド印刷・PDF 対応ブリーフィング Deck（Markdown 出力対応）を搭載。',
      ],
      en: [
        'Interactive 2D Molecule Sketcher & Live Property Radar: click any atom to swap elements (C/N/O/F/Cl/S), attach 10 medicinal-chemistry R-groups, or prune terminal atoms with full undo/redo, live 5-axis target-aware radar delta feedback, and 1-click candidate pool import.',
        'Custom Target Onboarding & Real PDB/AlphaFold 3D Cα Backbone: create and persist any new protein target (with quick TYK2 / GLP-1R / KRAS G12D presets and live AlphaFold/PDB metadata lookup) and render real RCSB PDB / AlphaFold Cα protein backbone ribbons in 3D Docking via a strict allowlisted bounded proxy.',
        'Multi-Axis Funnel Filter, Filtered-Subset Excel Export & 2–5 Molecule Side-by-Side Radar Compare: combine MW, LogS, Tox21, MoA, and Lipinski/clinical-gate filters with 25/50/100 paging, filtered-subset .xlsx download, and a 2–5 molecule 2D grid + overlaid radar + winner-highlighted comparison modal.',
        'Concise Executive vs Full Expert View Mode & Printable 5-Slide Boardroom Deck: persisted workspace density toggle plus a 5-slide print-ready (`print:break-after-page`) executive briefing deck with 1-click Print/PDF and Markdown export.',
      ],
    },
    changes: [
      {
        kind: 'added',
        module: 'Interactive 2D Molecule Sketcher & Live Target Radar',
        text: {
          zh: '新增图结构驱动的 2D 分子微调画板与实时靶点机制雷达，支持元素替换、10 种药化 R 基团挂载、撤销重做及一键入池。',
          ja: 'グラフ構造ベースの 2D 分子スケッチャーとリアルタイム 5 軸ターゲットレーダー、Undo/Redo・候補プール即時追加を実装。',
          en: 'Added graph-driven 2D molecule sketcher with element swaps, 10 MedChem R-groups, undo/redo, live 5-axis target-aware radar, and 1-click pool import.',
        },
      },
      {
        kind: 'added',
        module: 'Custom Target Onboarding & Real PDB/AlphaFold 3D Backbone',
        text: {
          zh: '新增任意新靶点一键建项弹窗与受严格校验保护的 `/api/external/pdb-backbone` 代理，3D 对接真实加载 RCSB PDB / AlphaFold Cα 主链骨架。',
          ja: '任意新規ターゲット作成モーダルと検証済み `/api/external/pdb-backbone` 経由の実 PDB/AlphaFold 3D Cα バックボーン描画を追加。',
          en: 'Added custom target onboarding modal and validated allowlisted `/api/external/pdb-backbone` endpoint rendering real RCSB PDB / AlphaFold Cα backbone ribbons in 3D Docking.',
        },
      },
      {
        kind: 'enhanced',
        module: 'Multi-Axis Funnel Filter & Multi-Molecule Radar Compare',
        text: {
          zh: '升级候选池多条件组合漏斗滑块、筛选子集 Excel 导出与 2–5 分子并排 2D 结构 + 叠加雷达 + 指标优胜矩阵对比弹窗。',
          ja: '候補プールの多軸ファネルフィルター、抽出サブセット Excel 出力、2〜5 分子並列 2D＋重ね合わせレーダー比較モーダルを追加。',
          en: 'Added multi-axis funnel sliders (MW/LogS/Tox21/MoA/rules), filtered-subset .xlsx export, and a 2–5 molecule side-by-side 2D + overlaid radar comparison modal.',
        },
      },
      {
        kind: 'added',
        module: 'Concise/Expert View Density & 5-Slide Boardroom Deck',
        text: {
          zh: '新增精简核心/完整专家全局密度切换（持久化）与 5 页打印就绪立项汇报 Deck（支持一键打印 PDF 与 Markdown 导出）。',
          ja: '精簡／エキスパート表示モード切替（永続化）と 5 スライド印刷・PDF・Markdown 対応ブリーフィング Deck を追加。',
          en: 'Added persisted Concise/Expert workspace density toggle and a print-ready 5-slide Boardroom Deck with Print/PDF and Markdown export.',
        },
      },
    ],
    modules: [
      'interactiveSketcher',
      'Interactive2DSketcherCard',
      'customTargetEngine',
      'CustomTargetOnboardingModal',
      'MolecularDocking3DView',
      'candidateFilterEngine',
      'MultiMoleculeCompareModal',
      'BoardroomSlideDeckModal',
    ],
  },
  {
    version: 'v1.25.0',
    date: '2026-12-17',
    timestamp: '2026-12-17 17:42 PST',
    releaseType: 'Minor',
    category: 'science',
    tag: {
      zh: 'ChEMBL / PubMed / AlphaFold DB 实时联动、机制驱动定向分子改构器、3D 双配体 PLIP 矩阵与 PyMOL 导出、多表 Excel 档案与可撤销只读分享',
      ja: 'ChEMBL／PubMed／AlphaFold DB リアルタイム連携、作用機序主導の分子改構オプティマイザ、3D 双配体 PLIP マトリクス＆PyMOL 出力、多シート Excel ＆取消可能シェアリンク',
      en: 'Live ChEMBL / PubMed / AlphaFold DB Integration, MoA-Guided Lead Optimizer, 3D Dual-Ligand PLIP Matrix & PyMOL Export, Multi-Sheet Excel & Revocable Read-Only Share Links',
    },
    summary: {
      zh: '全面打通「公开权威生物医药数据接入 → 机制瓶颈定向改构 → 3D 结合模式精准对比 → 科研成果多表交付与决策审评分享」闭环：工作台实时联动 AlphaFold DB 与 PubMed，湿实验校准一键回填 ChEMBL 实测 IC50/Ki；新增机制驱动一键定向分子改构器自动修复 GCK/EGFR/PPARG/Mpro 临床瓶颈；3D 对接支持一键临床对照叠加、关键残基 PLIP 距离对比矩阵及 PyMOL 脚本导出；同步交付 4 工作表 Excel (.xlsx) 科研档案、Go / Hold / Kill 决策门控、可撤销免登录只读审评快照与 390px 移动端零横向溢出适配。',
      ja: '外部公共データベース（AlphaFold DB / PubMed / ChEMBL）のリアルタイム連携、作用機序（MoA）ボトルネックを自動修復するワンクリック分子改構オプティマイザ、3D ドッキングの臨床対照オーバーレイ・残基別 PLIP 距離マトリクス・PyMOL (.pml) スクリプト出力、4 シート Excel (.xlsx) 研究アーカイブ、Go / Hold / Kill 意思決定ゲート、個人情報除去済みかつ即時取消可能な読み取り専用共有リンク、および 390px モバイル完全最適化を実装しました。',
      en: 'Closes the full translational research loop across live external biomedical databases (AlphaFold DB, PubMed, and 1-click ChEMBL IC50/Ki wet-lab backfill), a MoA-Guided Lead Optimizer that generates bioisosteric analogs to repair GCK/EGFR/PPARG/Mpro clinical bottlenecks, 3D Docking 1-click clinical comparator overlay with residue-level PLIP distance comparison matrix and PyMOL (.pml) export, zero-dependency 4-sheet Excel (.xlsx) research dossiers, persisted Go / Hold / Kill governance gates, PII-stripped revocable read-only share snapshots, and zero-overflow 390px mobile responsive polish.',
    },
    highlights: {
      zh: [
        '实时外部生物医药数据库联动（AlphaFold DB / PubMed / ChEMBL）：工作台实时查询靶点 AlphaFold 结构版本、pLDDT 分布与 PDB/mmCIF 链接及 PubMed 同行评审文献；湿实验校准支持一键拉取 ChEMBL 真实 IC50/Ki 并回填至校准散点图，服务端白名单代理配合本地精选缓存保障稳定可用。',
        '机制驱动的一键定向分子改构器（MoA-Guided Lead Optimizer）：针对 GCK 芳基砜低糖过激、EGFR 野生型毒性、PPARG TZD 水肿/心衰、Mpro PAINS 警示等临床瓶颈自动生成 6 个生物电子等排改构体，实时展示综合分/MoA 分/ESOL/4mM 倍数前后对比，支持单个或批量一键加入候选池。',
        '3D 分子对接与结合模式专业升级：支持一键临床对照配体叠加（如优胜候选体 vs 临床失败标杆）、关键口袋残基 PLIP 作用距离对比矩阵（Ångström 差值与临床机制注释），以及含 PDB 拉取与双配体坐标的 PyMOL（`.pml`）一键脚本导出。',
        '多表 Excel（`.xlsx`）交付、Go / Hold / Kill 决策门控与可撤销只读审评分享：零外部依赖生成 4 工作表（项目总览 / 全量候选 / 临床机制 / 湿实验 DMTA）标准 `.xlsx` 档案；研究记录新增 Go / Hold / Kill 决策状态与理由持久化（同步加固 Firestore 规则）；支持生成剥离隐私信息的免登录只读分享链接并随时撤销，同时优化 390px 移动端顶部导航实现零横向溢出。',
      ],
      ja: [
        'AlphaFold DB・PubMed リアルタイム連携パネルと、ChEMBL 実測 IC50/Ki データのワンクリック湿実験キャリブレーション反映を追加（ホワイトリストプロキシ＋フォールバックキャッシュ対応）。',
        'GCK 低血糖ペナルティ・EGFR 野生型毒性・PPARG TZD リスク・Mpro PAINS 等の臨床ボトルネックを狙い撃ちで修復する 6 種バイオアイソスター自動改構オプティマイザを実装。',
        '3D ドッキング画面にワンクリック臨床対照重ね合わせ、主要残基 PLIP 距離比較マトリクス＆臨床機序注釈、および PyMOL（.pml）スクリプト出力を追加。',
        '4 シート Excel（.xlsx）ドシエ出力、Go / Hold / Kill ガバナンス判定の Firestore 永続化、個人情報除去＆即時失効対応のログイン不要共有リンク、390px モバイル横スクロールゼロ対応を完了。',
      ],
      en: [
        'Live External Biomedical Databases (AlphaFold DB / PubMed / ChEMBL): real-time AlphaFold structure confidence, PDB/mmCIF links, and PubMed peer-reviewed literature panel in Workspace, plus 1-click ChEMBL experimental IC50/Ki fetch & wet-lab calibration backfill via allowlisted server proxies with curated fallback cache.',
        'MoA-Guided Lead Optimizer: targets clinical bottlenecks (GCK aryl-sulfone hypoglycemia lock, EGFR WT selectivity, PPARG TZD liability, Mpro PAINS alerts, KRAS/BRAF) to generate 6 valid bioisosteric analogs with live Before-vs-After ESOL/Tox21/MoA deltas and 1-click candidate pool import.',
        '3D Molecular Docking Upgrade: 1-click clinical comparator dual-ligand overlay, residue-by-residue PLIP interaction distance comparison matrix with clinical mechanism annotations, and complete PyMOL (.pml) script export.',
        'Multi-Sheet Excel (.xlsx) Dossier, Go / Hold / Kill Governance Gate & Revocable Share Links: zero-dependency 4-sheet OOXML .xlsx export, Firestore-validated Go / Hold / Kill decision fields, PII-stripped login-free read-only review snapshots (?share=...) with instant revocation (410 Gone), and zero-overflow 390px mobile header polish.',
      ],
    },
    changes: [
      {
        kind: 'added',
        module: 'Live External Bio DBs (AlphaFold / PubMed / ChEMBL)',
        text: {
          zh: '新增白名单服务端代理 `/api/external/alphafold` 并升级 ChEMBL/PubMed 容错缓存，工作台展示实时结构与文献，湿实验支持一键 ChEMBL IC50/Ki 回填。',
          ja: '許可ホスト制限付き `/api/external/alphafold` プロキシと ChEMBL/PubMed 連携パネル、湿実験へのワンクリック ChEMBL 反映を追加。',
          en: 'Added allowlisted `/api/external/alphafold` proxy, resilient ChEMBL/PubMed live+cache endpoints, Workspace bio-database panel, and 1-click ChEMBL wet-lab calibration backfill.',
        },
      },
      {
        kind: 'added',
        module: 'MoA-Guided Lead Optimizer',
        text: {
          zh: '新增机制驱动定向分子改构引擎与交互卡片，自动修复 Piragliatin 低糖过激等临床机制否决并支持前后对比与一键回流候选池。',
          ja: '臨床ボトルネック（GCK 低糖過活性等）を自動修復し、前後デルタ比較とワンクリック候補追加を行う分子改構エンジンを追加。',
          en: 'Added mechanism-guided bioisostere analog generator repairing GCK/EGFR/PPARG/Mpro clinical bottlenecks with live Before-vs-After deltas and 1-click pool import.',
        },
      },
      {
        kind: 'enhanced',
        module: '3D Molecular Docking Overlay, PLIP Matrix & PyMOL Export',
        text: {
          zh: '新增一键临床对照配体叠加、关键残基 PLIP 作用距离对比矩阵与临床机制注释，以及完整 PyMOL（`.pml`）脚本导出。',
          ja: 'ワンクリック臨床対照オーバーレイ、主要残基 PLIP 距離比較マトリクス＆機序注釈、PyMOL（.pml）出力を追加。',
          en: 'Added 1-click clinical comparator overlay, residue-level PLIP distance comparison matrix with clinical mechanism notes, and full PyMOL (.pml) script export.',
        },
      },
      {
        kind: 'added',
        module: 'Multi-Sheet .xlsx Dossier, Go/Hold/Kill Gate & Share Links',
        text: {
          zh: '新增零依赖 4 工作表 Excel（`.xlsx`）导出、研究记录 Go / Hold / Kill 决策门控与 Firestore 规则校验、可撤销免登录只读审评分享链接及 390px 移动端布局优化。',
          ja: '4 シート Excel（.xlsx）出力、Go / Hold / Kill 判定の Firestore ルール対応、取消可能な読み取り専用共有リンク、390px モバイル表示最適化を追加。',
          en: 'Added zero-dependency 4-sheet .xlsx workbook export, Go / Hold / Kill governance persistence & Firestore rules validation, revocable PII-stripped read-only share snapshots, and 390px zero-overflow mobile polish.',
        },
      },
    ],
    modules: [
      'externalBioService',
      'LiveBioDatabasesCard',
      'moaLeadOptimizer',
      'MoaLeadOptimizerCard',
      'pymolExport',
      'MolecularDocking3DView',
      'xlsxExport',
      'shareSnapshot',
      'SharedSnapshotReadOnlyView',
    ],
  },
  {
    version: 'v1.24.0',
    date: '2026-12-16',
    timestamp: '2026-12-16 08:15 PST',
    releaseType: 'Minor',
    category: 'science',
    tag: {
      zh: '靶点机制药效（MoA）校正排序引擎、GCK 葡萄糖依赖性变构动力学（S0.5 / Hill nH）与临床真实结局 100% 对齐实验室',
      ja: '標的メカニズム（MoA）補正ランキング、GCK グルコース依存性アロステリック動力学（S0.5 / Hill nH）＆実臨床アウトカム完全一致ラボ',
      en: 'Target-Mechanism (MoA) Translational Scoring, GCK Glucose-Dependence Allosteric Kinetics (S0.5 / Hill nH) & Clinical Outcome Alignment Lab',
    },
    summary: {
      zh: '直击纯理化（ESOL / Tox21 / QED / Lipinski）排序在 GKA 等复杂变构靶点上的盲区：引入结构驱动的靶点机制药效（MoA）评分与低糖过激一票否决机制，构建 1–20 mM 葡萄糖浓度–酶活 S 型 Hill 动力学模拟器，使 GCK 基准批次排序与真实临床结局达到 100% 一致（#1 多格列艾汀 > #2 TTP399 > #3 Piragliatin > #4 Globalagliatin），并支持一键注入历史失败标杆 MK-0941 对照。',
      ja: '物性（ESOL/Lipinski）単独評価の盲点を解消する標的メカニズム（MoA）補正スコアリングと GCK グルコース依存性 Hill 動力学ラボを搭載。3–5 mM 低糖域での過活性・低血糖ペナルティにより、実臨床アウトカム（#1 Dorzagliatin > #2 TTP399 > #3 Piragliatin > #4 Globalagliatin）との 100% 一致を達成し、MK-0941 対照のワンクリック追加にも対応しました。',
      en: 'Eliminates the pure PhysChem/Lipinski ranking blind spot on allosteric targets by integrating a structure-driven Target Mechanism-of-Action (MoA) scoring and low-glucose hypoglycemia veto gate. Models 1–20 mM sigmoidal GCK Hill kinetics (S0.5, nH, Vmax) to achieve 100% concordance with real-world GKA clinical outcomes (#1 Dorzagliatin > #2 TTP399 > #3 Piragliatin > #4 Globalagliatin) with 1-click MK-0941 benchmark injection.',
    },
    highlights: {
      zh: [
        '新增「结构驱动靶点机制药效（MoA）校正引擎」：识别 GKA 砜基全激活锁、羧酸肝选择性（OATP1B1 / GKRP 保留）与极性溶剂边调节尾，量化 S0.5、Hill 协同系数 nH、4 mM 空腹过激倍数、葡萄糖依赖指数（GDI）与 52 周持久度，同步纳入 SHAP 可解释归因分解。',
        '修复纯理化排序倒挂：工作台与预测页同步透明展示「理化基线分 → 机制校正分」，GCK 批次排序精准对齐真实临床结局（#1 多格列艾汀唯一获批 > #2 TTP399 肝选择性无低血糖 > #3 Piragliatin 低糖过激终止 > #4 Globalagliatin 礼来终止）。',
        '新增「GCK 葡萄糖依赖性变构动力学与临床结局对齐实验室」：交互拖动 2–18 mM 血糖探针滑块，直观对比空腹低糖警戒区（3–5 mM）与餐后高糖窗口（10–15 mM）各候选药酶活变化，并支持一键注入默沙东 II 期失败标杆 MK-0941 实时验证。',
      ],
      ja: [
        '構造ベースの標的メカニズム（MoA）スコアリングと低糖過活性ペナルティを導入し、SHAP 寄与分解にも統合。',
        'ワークスペースおよび予測画面で「物性基準スコア → MoA 補正スコア」を並置表示し、GCK 実臨床順序（Dorzagliatin > TTP399 > Piragliatin > Globalagliatin）と完全一致。',
        '2–18 mM 血糖プローブスライダー付き 1–20 mM シグモイド曲線と MK-0941 失敗ベンチマーク注入ボタンを実装。',
      ],
      en: [
        'Added structure-driven Target Mechanism (MoA) scoring & low-glucose hypoglycemia veto gate quantifying GCK S0.5, Hill nH, 4 mM fold over-activation, Glucose-Dependence Index (GDI), and 52-week durability, fully integrated into SHAP score attribution.',
        'Resolved the PhysChem-only ranking inversion: Workspace and Predictions transparently display PhysChem baseline vs MoA-calibrated scores with 100% GKA clinical concordance (#1 Dorzagliatin > #2 TTP399 > #3 Piragliatin > #4 Globalagliatin).',
        'Added interactive GCK Sigmoidal Kinetics & Clinical Alignment Lab featuring a live 2–18 mM blood glucose probe slider (highlighting 3–5 mM fasting danger vs 10–15 mM postprandial target zones) and 1-click Merck MK-0941 historical failure injection.',
      ],
    },
    changes: [
      {
        kind: 'added',
        module: 'Target Mechanism Pharmacology & GCK Kinetics Engine',
        text: {
          zh: '构建基于 SMILES 结构的 GCK Hill 变构动力学模型（S0.5 / nH / 4mM 过激倍数 / GDI / 持久度）与多靶点 MoA 机制判据。',
          ja: 'SMILES 構造ベースの GCK Hill アロステリック動力学モデルおよび標的 MoA 評価エンジンを構築。',
          en: 'Built SMILES-driven GCK Hill allosteric kinetics engine (S0.5, nH, 4 mM fold-jump, GDI, durability) and target MoA pharmacology rules.',
        },
      },
      {
        kind: 'enhanced',
        module: 'Prioritization Ranking, SHAP Attribution & Interactive Kinetics Lab',
        text: {
          zh: '将机制药效与低糖一票否决机制融入核心排序及 SHAP 归因，并新增 1–20 mM 交互式 S 型动力学曲线与 MK-0941 一键对照。',
          ja: 'コアランキングと SHAP 帰属へ MoA 補正を統合し、1–20 mM インタラクティブ動力学曲線と MK-0941 対照機能を追加。',
          en: 'Integrated MoA calibration and safety veto into core ranking & SHAP attribution, plus interactive 1–20 mM sigmoidal curve and 1-click MK-0941 benchmark.',
        },
      },
    ],
    modules: [
      'targetMechanismEngine',
      'TargetMechanismKineticsCard',
      'ResearchWorkspace',
      'PredictionDashboard',
    ],
  },
  {
    version: 'v1.23.0',
    date: '2026-12-15',
    timestamp: '2026-12-15 17:00 PST',
    releaseType: 'Minor',
    category: 'science',
    tag: {
      zh: '虚拟患者队列临床疗效瀑布图/KM 生存模拟、全球准入定价与 10 年专利悬崖营收模型、3D 构象应变能与 IMHB 变色龙透膜实验室、看板去重速查与全三语专业指引',
      ja: '仮想患者コホート臨床有効性ウォーターフォール／KM シミュレーション、グローバル薬価＆10年 LoE 売上モデル、3D 配座ひずみ・IMHB 変色龍透過性ラボ、カード統合検索＆完全3言語ガイダンス',
      en: 'Virtual Patient Cohort Clinical Efficacy Waterfall/KM Simulator, Global Market Access & 10-Yr LoE Revenue Model, 3D Conformational Strain & IMHB Lab, Dashboard Quick-Filter & Full Trilingual Guidance',
    },
    summary: {
      zh: '将干实验从药化与 PK 延伸至临床疗效终点预测与全球商业化回报闭环：新增 N=40 虚拟患者队列瀑布图与 Kaplan-Meier 生存/降糖/抗病毒对比模拟、US/EU5/中国国谈（NRDL）10 年峰值销售与专利悬崖营收模型、水相 vs 脂膜 3D 构象应变能与分子内氢键（IMHB）变色龙透膜实验室，并完成看板重复卡片精简、实时关键词速查栏及全模块中/日/英三语专业建议本地化。',
      ja: '臨床エンドポイント予測から商業化収益モデルまで一気通貫で拡張しました。N=40 仮想患者コホートのウォーターフォール＆KM/血糖/抗ウイルス曲線シミュレーション、US/EU5/中国 NRDL 10年売上・特許クリフモデル、水相 vs 脂質膜 3D 配座ひずみ・IMHB 変色龍透過性ラボを搭載し、重複カード整理・リアルタイムキーワード検索・動的ガイダンスの完全3言語化を達成しました。',
      en: 'Closes the loop from medicinal chemistry to clinical efficacy readouts and commercial revenue forecasting with an N=40 Virtual Patient Cohort Waterfall & KM/Glycemic/Antiviral simulator, a US/EU5/China NRDL 10-year Peak Sales & LoE cliff model, an Aqueous vs Membrane 3D Conformational Strain & IMHB Chameleonicity lab, consolidated zero-duplicate dashboards with live keyword quick-filtering, and full trilingual localization of dynamic scientific guidance.',
    },
    highlights: {
      zh: [
        '新增「虚拟患者队列临床疗效模拟（瀑布图 + KM 曲线）」：按肿瘤（RECIST 1.1 CR/PR/SD/PD 与 PFS 风险比 HR）、代谢（ΔHbA1c 降糖持久性）与抗病毒（Day-5 病毒载量降幅与康复曲线）自动适配，支持低/RP2D/高三档剂量与生物标志物富集切换，直观权衡 ORR 与 ≥3 级不良反应率。',
        '新增「全球市场准入、医保定价与 10 年峰值销售 / 专利悬崖模型」：一键切换美国商业医保、欧洲 EU5 HTA 与中国国谈（NRDL），实时调节净药价、峰值份额与上市年份，推演峰值销售额、10 年累计净收入、准入分级及专利到期后仿制药侵蚀曲线。',
        '新增「3D 构象应变能、IMHB 与变色龙透膜实验室」：对比水相（ε=78）与脂双层膜相（ε=4.8）下的暴露 TPSA 与屏蔽有效 eTPSA（ΔTPSA），识别 5/6 元分子内氢键环与变色龙透膜指数，并拆解生物活性构象扭转应变能。',
        '精简预测与 AI 发现看板中的旧版重复卡片，在角色聚焦条新增实时关键词速查栏与一键重置，并将 PROTAC/ADC、多剂量稳态 PK 与全球加速审评动态建议全面中/日/英三语化。',
      ],
      ja: [
        '仮想患者 N=40 コホート有効性シミュレーター（RECIST 1.1 腫瘍縮小ウォーターフォール＆KM PFS・ΔHbA1c・抗ウイルス曲線）を追加し、低/RP2D/高用量およびバイオマーカー濃縮切替による ORR と Grade ≥3 AE のトレードオフを可視化。',
        'US 民間保険・EU5 HTA・中国 NRDL 国談の薬価・ピークシェア・上市年スライダーから 10 年累計売上と特許クリフ（LoE）浸食を推計する商業アクセスモデルを実装。',
        '水相（ε=78）と脂質膜（ε=4.8）切替で eTPSA 遮蔽量（ΔTPSA）、5/6員 IMHB 環、変色龍指数および結合配座ひずみエネルギーを算出する 3D 配座ラボを追加。',
        '重複レガシーカードを統合し、ロールバーにリアルタイム検索フィルターを追加、さらに PROTAC/ADC・定常 PK・規制パスウェイの動的ガイダンスを完全 3 言語化しました。',
      ],
      en: [
        'Added N=40 Virtual Patient Cohort Clinical Efficacy Simulator adapting automatically across Oncology (RECIST 1.1 Waterfall & KM PFS vs SoC), Metabolic/T2DM (ΔHbA1c Waterfall & glycemic durability), and Antiviral (Day-5 viral load drop & recovery) with Low/RP2D/High dose and Biomarker-Enriched toggles.',
        'Added Global Market Access, Net Pricing & 10-Year Peak Sales / LoE Revenue Model across US Commercial, EU5 HTA, and China NRDL with interactive net price, peak share, and launch year controls.',
        'Added 3D Conformational Strain Energy, IMHB & Chameleonic Permeability Lab contrasting Water (ε=78) exposed TPSA vs Membrane (ε=4.8) shielded eTPSA, 5-/6-membered IMHB ring motifs, Chameleonicity Index, and bioactive torsional strain energy.',
        'Consolidated duplicate legacy Modality/MMP cards out of Predictions & AI Discovery, added a real-time keyword quick-filter inside the Role Focus bar, and localized all dynamic PROTAC/ADC, Steady-State PK, and Regulatory guidance across zh/ja/en.',
      ],
    },
    changes: [
      {
        kind: 'added',
        module: 'Virtual Patient Cohort Clinical Efficacy Simulator',
        text: {
          zh: '新增 N=40 虚拟患者队列瀑布图与对照生存/疗效曲线，支持三类适应症自动切换、剂量档位与伴随诊断富集权衡。',
          ja: 'N=40 仮想患者コホートのウォーターフォール＆KM/有効性曲線シミュレーター（3疾患領域対応・用量＆バイオマーカー切替）を追加。',
          en: 'Added deterministic N=40 Virtual Patient Cohort Waterfall & KM/Efficacy curve simulator across Oncology, Metabolic, and Antiviral targets.',
        },
      },
      {
        kind: 'added',
        module: 'Global Market Access & 10-Year Peak Sales / LoE Model',
        text: {
          zh: '新增 US / EU5 / 中国国谈（NRDL）净药价、峰值份额与专利到期悬崖 10 年营收柱状预测模型。',
          ja: 'US・EU5・中国 NRDL 別の薬価・ピークシェア・LoE 特許クリフ 10 年売上モデルを追加。',
          en: 'Added US Commercial, EU5 HTA, and China NRDL 10-year revenue ramp and post-LoE generic erosion model.',
        },
      },
      {
        kind: 'added',
        module: '3D Conformational Strain Energy & IMHB Permeability Lab',
        text: {
          zh: '新增水相/脂膜介质切换、IMHB 5/6 元环识别、有效 eTPSA 降幅、变色龙指数与扭转应变能评估。',
          ja: '水相／脂質膜切替による IMHB 環検出・有効 eTPSA・変色龍指数・配座ひずみエネルギー解析ラボを追加。',
          en: 'Added Water vs Membrane dielectric switching, 5-/6-membered IMHB motif detection, eTPSA shielding, Chameleonicity Index, and torsional strain energy analysis.',
        },
      },
      {
        kind: 'enhanced',
        module: 'Dashboard Consolidation, Live Quick-Filter & Trilingual Guidance',
        text: {
          zh: '移除旧版重复卡片、新增角色条实时关键词过滤，并完成前沿形态、稳态 PK 与加速审评动态指引的中/日/英三语化。',
          ja: '旧重複カードの整理、リアルタイムキーワード検索バー追加、および動的ガイダンスの完全 3 言語化を実施。',
          en: 'Removed legacy duplicate cards, added real-time keyword quick-filtering in Role Focus Bar, and localized all dynamic modality/PK/regulatory guidance across zh/ja/en.',
        },
      },
    ],
    modules: [
      'ClinicalEfficacyWaterfallCard',
      'CommercialAccessCard',
      'ConformationImhbCard',
      'RoleFocusBar',
      'PredictionDashboard',
      'DiscoveryAutopilotView',
    ],
  },
  {
    version: 'v1.22.0',
    date: '2026-12-14',
    timestamp: '2026-12-14 23:10 PST',
    releaseType: 'Minor',
    category: 'science',
    tag: {
      zh: '前沿新分子形态（PROTAC / ADC）、多剂量稳态 PK 模拟、全球竞争格局与加速审评匹配、SAR 活性悬崖矩阵与会话 JSON 快照',
      ja: '次世代モダリティ（PROTAC / ADC）、反復投与定常 PK、グローバル競合＆迅速審査マッチング、SAR クリフ解析＆セッション JSON スナップショット',
      en: 'Next-Gen Modality Lab (PROTAC / ADC), Multi-Dose Steady-State PK Simulator, Global Regulatory Pathway Matcher, SAR Activity Cliff Matrix & Session JSON Archive',
    },
    summary: {
      zh: '将平台能力从传统 Ro5 小分子拓展至前沿新分子形态与多日临床给药方案，新增 PROTAC / ADC 实验室、7–14 天多剂量稳态 PK 与漏服模拟、全球竞品/专利悬崖及 FDA/NMPA/EMA 加速审评匹配、批次 SAR 活性悬崖（SALI）矩阵、资产气泡图引线精修与研究会话 JSON 一键导出/恢复。',
      ja: '次世代モダリティ（bRo5 PROTAC・ADC ペイロード）、7〜14日反復投与定常 PK・飲み忘れシミュレーション、グローバル競合・特許クリフ＆FDA/NMPA/EMA 迅速審査適合、バッチ SAR 活性クリフ（SALI）解析、ポートフォリオ引出線改善、研究セッション JSON エクスポート/復元を追加しました。',
      en: 'Extends discovery into next-gen modalities and multi-dose clinical pharmacology with a bRo5 PROTAC & ADC Payload lab, 7–14 day steady-state PK & missed-dose simulator, global competitive landscape & FDA/NMPA/EMA expedited pathway matcher, batch SAR Activity Cliff (SALI) analyzer, leader-line portfolio chart polish, and portable JSON session snapshots.',
    },
    highlights: {
      zh: [
        '新增「前沿新分子形态实验室」：一键切换 PROTAC 降解剂（CRBN/VHL E3、Rigid/PEG/Alkyl 连接子、AbbVie MPS 与 bRo5 五维边界、三元协同 α）与 ADC 载荷（DAR 2–8、HIC 疏水聚集与旁观者效应）。',
        '新增「多剂量稳态 PK 与临床给药方案模拟器」：支持 QD/BID/QW、PO/IV/SC 给药途径、首日 2× 负荷剂量及第 4 天漏服模拟，实时测算稳态峰谷比、蓄积因子与 Time > IC90 靶点覆盖率。',
        '新增「全球靶点竞争格局与 FDA / NMPA / EMA 加速审评通道匹配」：对标同靶点临床/上市标杆及专利悬崖年份，自动评估 Fast Track、Breakthrough、Orphan、NMPA 突破性治疗与 EMA PRIME 资格及预计缩减月数。',
        '新增「批次 SAR 活性悬崖（SALI）矩阵」快速定位高敏感药化位点；精修跨项目气泡图密集区引线避让算法，并在工作台上线研究会话 JSON 快照导出与一键导入恢复。',
      ],
      ja: [
        'PROTAC（CRBN/VHL・リンカー骨格・AbbVie MPS・bRo5 検証・協同性 α）と ADC ペイロード（DAR 2–8・HIC 凝集・バイスタンダー透過）を切り替える次世代モダリティラボを追加。',
        'QD/BID/QW・PO/IV/SC・負荷投与・飲み忘れ再現を備えた 7〜14 日反復投与定常状態 PK シミュレーター（峰谷比・蓄積 R・Time > IC90）を実装。',
        'グローバル競合ベンチマーク・特許クリフおよび FDA / NMPA / EMA 迅速審査パスウェイ適合マトリクスを追加。',
        'Morgan 指紋 Tanimoto × 物性急変の SAR 活性クリフ（SALI）解析、密集バブルの引出線ラベル改善、研究セッション JSON スナップショット入出力を実装。',
      ],
      en: [
        'Added Next-Gen Modality Lab toggling bRo5 PROTAC Degraders (CRBN/VHL, Rigid/PEG/Alkyl linkers, AbbVie MPS, cooperativity α) and ADC Linker-Payloads (DAR 2–8, HIC aggregation, bystander permeability).',
        'Added 7–14 day Multi-Dose Steady-State PK Simulator (QD/BID/QW, PO/IV/SC, Day-1 2× loading dose, Day-4 missed dose) quantifying peak/trough swings, accumulation R, and steady-state Time > IC90.',
        'Added Global Competitive Landscape & FDA / NMPA / EMA Accelerated Regulatory Pathway Matcher covering target peer benchmarks, patent cliffs, and estimated review months saved.',
        'Added Batch SAR Activity Cliff (SALI) Analyzer, upgraded Portfolio Bubble Matrix with radial fan-out leader lines, and added portable Workspace Session JSON export/restore.',
      ],
    },
    changes: [
      {
        kind: 'added',
        module: 'Next-Gen Modality Lab (PROTAC / ADC)',
        text: {
          zh: '构建 bRo5 PROTAC 三元复合物与 AbbVie MPS 评分引擎及 ADC DAR/HIC 聚集/旁观者效应评估实验室。',
          ja: 'bRo5 PROTAC 三者複合体・AbbVie MPS 評価および ADC DAR/HIC・バイスタンダー評価ラボを構築。',
          en: 'Built bRo5 PROTAC AbbVie MPS & cooperativity engine plus ADC DAR / HIC aggregation & bystander lab.',
        },
      },
      {
        kind: 'added',
        module: 'Multi-Dose Steady-State PK & Global Regulatory',
        text: {
          zh: '新增 7–14 天连续给药叠加 PK 模拟器与全球竞品/专利悬崖/FDA-NMPA-EMA 加速审评通道匹配矩阵。',
          ja: '7〜14 日反復投与 PK シミュレーターおよびグローバル競合・FDA/NMPA/EMA 迅速審査適合マトリクスを追加。',
          en: 'Added 7–14 day linear superposition steady-state PK simulator and global peer / FDA-NMPA-EMA expedited pathway matcher.',
        },
      },
      {
        kind: 'enhanced',
        module: 'SAR Activity Cliffs, Portfolio Matrix & Session Archive',
        text: {
          zh: '新增 Morgan 指纹两两 SALI 活性悬崖矩阵、跨项目气泡图引线防重叠排布与研究会话 JSON 离线导入/导出。',
          ja: 'ペアワイズ SALI 活性クリフ解析、ポートフォリオ・バブル図の引出線配置改善、研究セッション JSON 入出力を追加。',
          en: 'Added pairwise Morgan SALI Activity Cliff matrix, leader-line portfolio label layout, and portable JSON session snapshot import/export.',
        },
      },
    ],
    modules: [
      'ModalityDesignLabCard',
      'SteadyStatePkCard',
      'GlobalRegulatoryCard',
      'SarActivityCliffCard',
      'PortfolioMatrixCard',
    ],
  },
  {
    version: 'v1.21.0',
    date: '2026-12-14',
    timestamp: '2026-12-14 20:15 PST',
    releaseType: 'Minor',
    category: 'science',
    tag: {
      zh: '临床食物效应与肝肾调量、ICH S10 光毒与 S5 生殖毒理、CDx 伴随诊断入组漏斗、打印级 PDF 立项简报与跨项目资产组合矩阵',
      ja: '食事効果＆肝腎障害用量調整、ICH S10 光毒・S5 生殖発生毒性、CDx 患者選抜ファネル、印刷用 PDF ドシエ＆ポートフォリオ・マトリクス',
      en: 'Clinical Food Effect & Renal/Hepatic Dosing, ICH S10 Phototoxicity & S5 EFD Safety, CDx Patient Screening Funnel, Printable PDF Dossier & Portfolio Bubble Matrix',
    },
    summary: {
      zh: '面向临床药理审评、IND 专项安评与高管管线决策，新增食物效应与肝/肾功能不全调量实验室、ICH S10 光毒与 ICH S5 生殖毒理（EFD/避孕洗脱期）、伴随诊断（CDx）患者入组漏斗，以及一键打印级 PDF 立项简报与跨项目资产组合泡泡图。',
      ja: '臨床薬理審査・IND 特別毒性・パイプライン意思決定に向け、食事効果＆肝腎機能障害用量調整ラボ、ICH S10 光毒・S5 EFD ラボ、CDx スクリーニング・ファネル、印刷用 PDF ドシエおよびポートフォリオ・バブルマトリクスを追加しました。',
      en: 'Completes clinical pharmacology, IND special toxicology, and portfolio executive decisioning with Food Effect & Renal/Hepatic Dosing, ICH S10 Phototoxicity & S5 EFD Safety, CDx Screening Funnel, Printable Executive PDF Dossier, and Cross-Project Portfolio Bubble Matrix.',
    },
    highlights: {
      zh: [
        '新增临床药理食物效应（空腹 vs 高脂餐 24h PK 曲线）与 6 类肝/肾功能不全人群（Child-Pugh A/B/C · CKD 3–5 期）暴露倍增、减量策略及 FDA/NMPA 说明书草案。',
        '新增 ICH S10 光毒性（260–500 nm 模拟 UV-Vis 光谱与 1,000 MEC 法定豁免线、眼部黑色素亲和）与 ICH S5 胎盘通透率、EFD 致畸警示及育龄受试者避孕洗脱期计算。',
        '新增伴随诊断（CDx）五阶段患者筛选漏斗，支持实时切换组织 NGS / 液体活检 ctDNA / RT-PCR 并调节目标样本量与中心数，自动测算筛败率、检测预算与入组月数。',
        '新增一键「打印级 PDF 立项简报」（含 2D 分子结构与全维数据 + 独立 HTML 下载），并在历史对比页新增跨项目资产组合决策矩阵（TPP 达标度 vs 临床风险 vs eNPV 泡泡图）。',
      ],
      ja: [
        '空腹 vs 高脂肪食 24h PK 推移および肝機能（Child-Pugh A/B/C）・腎機能（CKD 3–5）6 コホートの用量調整表と添付文書ドラフトを追加。',
        'ICH S10 光毒性（UV-Vis 模擬スペクトル・MEC 1,000 基準線）と ICH S5 胎盤移行・EFD アラート・避妊ウォッシュアウト期間算出を実装。',
        '組織 NGS / ctDNA / PCR 切替対応の 5 段階 CDx 患者スクリーニング・ファネル（脱落率・診断費・組入れ期間）を追加。',
        '2D 構造付き印刷用 PDF ドシエ（HTML 出力対応）と、履歴ページ上のクロスプロジェクト・ポートフォリオ意思決定バブルマトリクスを追加。',
      ],
      en: [
        'Added Clinical Pharmacology Food Effect (24h Fasted vs High-Fat Fed curve) and 6-cohort Renal/Hepatic impairment dosing matrix with draft FDA/EMA label text.',
        'Added ICH S10 Phototoxicity (260–500 nm simulated UV-Vis curve vs 1,000 MEC statutory cutoff) and ICH S5 placental transfer, EFD alerts, and WOCBP contraception washout.',
        'Added interactive 5-stage CDx Patient Screening Funnel with Tissue NGS / Liquid ctDNA / PCR toggle, target N & site sliders, diagnostic budget, and enrollment duration.',
        'Added 1-click Printable Executive PDF Dossier modal (with 2D structure + standalone HTML download) and Cross-Project Portfolio Bubble Matrix (TPP vs Risk vs eNPV) in History.',
      ],
    },
    changes: [
      {
        kind: 'added',
        module: 'Clinical Pharmacology & Labeling',
        text: {
          zh: '实现 Food Effect 空腹/高脂餐 PK 对比与肝损 Child-Pugh A/B/C、肾损 eGFR 剂量调整引擎及说明书草案生成。',
          ja: '空腹/高脂肪食 PK 比較および肝腎機能障害コホート用量調整エンジンと添付文書ドラフト生成を実装。',
          en: 'Implemented Fed vs Fasted PK simulator, Child-Pugh & CKD renal/hepatic dosing matrix, and FDA/EMA draft dosing label generator.',
        },
      },
      {
        kind: 'added',
        module: 'ICH S10 & S5 Special Toxicology',
        text: {
          zh: '新增 290–700 nm 发色团 MEC 估算、UV-Vis 吸收光谱图、胎盘通透比与 5×t1/2 避孕洗脱期计算，并自动同步至 Pre-IND 申报包。',
          ja: '290–700 nm 発色団 MEC 推定・UV-Vis スペクトル・胎盤移行比・避妊期間計算を追加し、Pre-IND 出力へ自動連携。',
          en: 'Added 290–700 nm chromophore MEC screening, UV-Vis SVG plot, placental transfer, and 5×t1/2 contraception washout synced to Pre-IND export.',
        },
      },
      {
        kind: 'added',
        module: 'CDx Stratification & Executive Decisioning',
        text: {
          zh: '构建 CDx 五阶段临床入组漏斗、打印级 PDF 立项简报弹窗与历史对比页跨项目资产组合决策泡泡图。',
          ja: 'CDx 5段階組入れファネル、印刷用 PDF 立案ドシエ、およびポートフォリオ・バブルマトリクスを構築。',
          en: 'Built 5-stage CDx enrollment funnel, Printable Executive PDF Dossier modal, and Cross-Project Portfolio Bubble Matrix in History view.',
        },
      },
    ],
    modules: [
      'FoodEffectSpecialPopCard',
      'IchS10S5SafetyCard',
      'CdxScreeningFunnelCard',
      'PrintableDossierModal',
      'PortfolioMatrixCard',
    ],
  },
  {
    version: 'v1.20.0',
    date: '2026-12-14',
    timestamp: '2026-12-14 19:00 PST',
    releaseType: 'Minor',
    category: 'science',
    tag: {
      zh: '多器官 PBPK 组织分布与 CNS-MPO、ICH M7 致突变杂质与亚硝胺 (NDSRI/CPCA)、反应代谢物与 DILI-Sim 肝毒矩阵、岗位聚焦视图切换',
      ja: '多臓器 PBPK 組織分布＆CNS-MPO、ICH M7 変異原性不純物・ニトロソアミン (CPCA)、反応性代謝物＆DILI-Sim マトリクス、職種フォーカス切替',
      en: 'Multi-Organ PBPK Tissue & CNS-MPO Lab, ICH M7 Mutagenic Impurity & Nitrosamine (CPCA) Compliance, Reactive Metabolite & DILI-Sim/BSEP Risk Matrix, and Role-Focused Workspace Switcher',
    },
    summary: {
      zh: '面向转化医学组织暴露预测、FDA/EMA 亚硝胺合规、特异质肝毒（iDILI）早期脱毒与长页面岗位聚焦四大核心升级：新增「多器官 PBPK 组织分布（Kp / Kp,uu）与 CNS-MPO 透脑模拟器」，基于 Rodgers-Rowland 机理评估脑、肝、肾、心、肺及肿瘤/靶器官 6 大组织分配、辉瑞 CNS-MPO 六维评分、溶酶体磷脂沉积风险及 24h 血浆 vs 器官游离浓度覆盖曲线；上线「ICH M7 致突变杂质与亚硝胺（NDSRI / CPCA）合规限度实验室」，自动扫描仲胺/叔胺/芳香胺风险位点，按 FDA/EMA CPCA 1–5 级效力计算每日可接受摄入量 AI（26.5–1500 ng/day）与原料药 ppm 放行限度并输出 Class 1–5 清除因子表；推出「反应代谢物（GSH/KCN 捕获）与特异质肝损伤（DILI-Sim / BSEP）风险矩阵」，绘制 FDA Rule-of-Two 二维风险象限图，量化日均共价负荷与 BSEP 抑制并提供结构脱毒改构建议，三项结果均自动同步至 Pre-IND 申报书；同时在性质预测与 AI 新药发现页新增「岗位聚焦视图切换条（全部全景 / 药化与 SAR / DMPK 与毒理 / CMC 与专利 / 临床与商业）」并自动记住用户偏好。',
      ja: 'トランスレーショナル組織曝露・ICH M7 ニトロソアミン規制対応・特異体質性肝障害（iDILI）早期予測・職種別UX最適化の4大機能を追加：Rodgers-Rowland 機構に基づく6臓器 PBPK 分配係数（Kp/Kp,uu）・Pfizer CNS-MPO 6要素評価・24h 非結合型濃度曲線、FDA/EMA CPCA 1–5 区分による AI（ng/day）・原薬 ppm 規格・パージ係数評価、FDA Rule-of-Two 2次元象限図・共有結合負荷・BSEP 阻害・GSH/KCN トラップ提案（Pre-IND自動同期）、さらに職種別フォーカス表示バー（全体/創薬化学/DMPK/CMC/臨床）を搭載しました。',
      en: 'Delivered four major translational PK, regulatory CMC, hepatotoxicity de-risking, and UX ergonomics upgrades: launched the Multi-Organ PBPK Tissue Partitioning (Kp / Kp,uu) & Pfizer CNS-MPO Lab (6-organ Rodgers-Rowland distribution, 6-component CNS-MPO score, phospholipidosis screening, and interactive 24h plasma vs organ unbound exposure SVG curves); added the ICH M7 Mutagenic Impurity & Nitrosamine (NDSRI / CPCA) Compliance Lab (automated amine/genotoxic motif scanning, FDA/EMA CPCA Categories 1–5 AI 26.5–1500 ng/day, exact API ppm limit derivation, and Class 1–5 purge factor matrix); introduced the Reactive Metabolite (GSH/KCN Trapping) & Idiosyncratic DILI (DILI-Sim / BSEP) Risk Matrix (calibrated 2D FDA Rule-of-Two quadrant SVG with clinical drug benchmarks, daily covalent burden, BSEP IC50, and MedChem detox swaps), all auto-synced into Pre-IND Markdown dossiers; and added a persistent Role Focus Workspace Switcher across Predictions and AI Discovery.',
    },
    highlights: {
      zh: [
        '多器官 PBPK 组织分布与 CNS-MPO（PbpkTissueCnsCard）：6 大器官 Kp/Kp,uu、辉瑞 CNS-MPO 六维条形分解、溶酶体磷脂沉积预警及交互式 24h 血浆/靶器官游离浓度曲线。',
        'ICH M7 与亚硝胺 CPCA 合规实验室（IchM7NitrosamineCard）：仲胺/叔胺/苯胺风险扫描、CPCA 1–5 级 AI（ng/day）与原料药 ppm 限度自动换算及 Class 1–5 清除因子矩阵。',
        '反应代谢物与特异质肝毒 DILI-Sim 矩阵（ReactiveMetaboliteDiliCard）：FDA Rule-of-Two 二维象限 SVG 图（含 6 种经典对照药）、日共价负荷、BSEP IC50 与 GSH/KCN 捕获方案，同步写入 Pre-IND。',
        '岗位聚焦视图切换条（RoleFocusBar）：一键按「药化与 SAR / DMPK 与毒理 / CMC 与专利 / 临床与商业」精简长页面并记忆偏好，与悬浮目录实时联动。',
      ],
      ja: [
        '多臓器 PBPK・CNS-MPO ラボ（PbpkTissueCnsCard）：6臓器 Kp/Kp,uu、CNS-MPO 6要素分解、リン脂質症リスク、24h 血漿/臓器非結合曲線。',
        'ICH M7・ニトロソアミン CPCA ラボ（IchM7NitrosamineCard）：CPCA 1–5 区分 AI 算出、原薬 ppm 限度値および Class 1–5 パージ係数表。',
        '反応性代謝物・DILI-Sim マトリクス（ReactiveMetaboliteDiliCard）：FDA Rule-of-Two 2D象限図、共有結合負荷、BSEP IC50、GSH/KCN トラップ計画（Pre-IND同期）。',
        '職種フォーカス切替バー（RoleFocusBar）：創薬化学・DMPK・CMC・臨床の単一領域表示へワンクリック切替し設定を自動保存。',
      ],
      en: [
        'Multi-Organ PBPK & CNS-MPO Lab (PbpkTissueCnsCard): 6-organ Rodgers-Rowland Kp/Kp,uu, 6-component Pfizer CNS-MPO breakdown, phospholipidosis screening, and interactive 24h plasma vs organ unbound curves.',
        'ICH M7 & Nitrosamine CPCA Compliance Lab (IchM7NitrosamineCard): Automated amine/genotoxic motif audit, CPCA Category 1–5 AI (ng/day), exact API ppm specification limits, and Class 1–5 purge factor matrix.',
        'Reactive Metabolite & DILI-Sim/BSEP Risk Matrix (ReactiveMetaboliteDiliCard): Calibrated 2D FDA Rule-of-Two quadrant SVG with 6 clinical benchmarks, daily covalent burden, BSEP IC50, and GSH/KCN trapping plans synced to Pre-IND.',
        'Role Focus Workspace Switcher (RoleFocusBar): Persistent 1-click discipline filtering (All / MedChem & SAR / DMPK & Safety / CMC & Patent / Clinical & BD) synchronized with the Sticky Section TOC.',
      ],
    },
    changes: [
      {
        kind: 'added',
        module: 'PBPK Tissue & CNS-MPO',
        text: {
          zh: '新增 6 器官（脑/肝/肾/心/肺/肿瘤）Rodgers-Rowland 分配系数、辉瑞 CNS-MPO 评分与可切换器官的 24h 游离浓度覆盖曲线。',
          ja: '6臓器 Rodgers-Rowland 分配係数、Pfizer CNS-MPO 6要素評価、臓器切替可能な 24h 非結合型曝露曲線を追加。',
          en: 'Added 6-organ Rodgers-Rowland tissue partitioning, 6-component Pfizer CNS-MPO scoring, and interactive 24h unbound exposure curves.',
        },
      },
      {
        kind: 'added',
        module: 'ICH M7 & Nitrosamine',
        text: {
          zh: '上线 FDA/EMA CPCA 1–5 级亚硝胺效力分类、每日 AI（ng/day）与原料药 ppm 限度换算及 ICH M7 Class 1–5 清除因子表。',
          ja: 'FDA/EMA CPCA 1–5 区分ニトロソアミン許容摂取量・原薬 ppm 限度値および ICH M7 パージ係数表を実装。',
          en: 'Launched FDA/EMA CPCA Category 1–5 nitrosamine AI/ppm limit derivation and ICH M7 Class 1–5 purge factor assessment.',
        },
      },
      {
        kind: 'added',
        module: 'Reactive Metabolite & iDILI',
        text: {
          zh: '推出生物活化结构警示、FDA Rule-of-Two 二维 DILI-Sim 象限图、BSEP 抑制评估与 GSH/KCN 捕获方案，并自动同步至 Pre-IND 申报书。',
          ja: '代謝活性化アラート、FDA Rule-of-Two 2D象限図、BSEP 阻害、GSH/KCN トラップ計画を追加し Pre-IND へ自動同期。',
          en: 'Added bioactivation alert scanning, 2D FDA Rule-of-Two DILI-Sim quadrant plot, BSEP inhibition, and GSH/KCN assay plans auto-synced to Pre-IND.',
        },
      },
      {
        kind: 'enhanced',
        module: 'Role Focus UX',
        text: {
          zh: '在性质预测与 AI 新药发现页新增可记忆偏好的 5 类岗位聚焦视图切换条，大幅减轻长页面纵向滚动负担。',
          ja: '物性予測および AI 創薬ページに環境設定保存付きの職種別フォーカス表示バーを追加。',
          en: 'Added persistent 5-role discipline focus filter bars across Predictions and AI Discovery dashboards to eliminate long-scroll fatigue.',
        },
      },
    ],
    modules: [
      'PBPK Tissue & CNS-MPO',
      'ICH M7 & Nitrosamine CPCA',
      'Reactive Metabolite & DILI-Sim',
      'Role Focus Workspace Filter',
    ],
  },
  {
    version: 'v1.19.0',
    date: '2026-12-14',
    timestamp: '2026-12-14 18:15 PST',
    releaseType: 'Minor',
    category: 'science',
    tag: {
      zh: '历史版本 · 临床 DDI 与转运体实验室、CMC 盐型/共晶与 ICH Q1A 强制降解、Phase II 样本量与 eNPV 评估、科研目录快跳栏与可视化片段拼装器',
      ja: '履歴 · 臨床 DDI＆トランスポーターラボ、CMC 塩型・FaSSIF溶出・強制分解、Phase II 症例数・eNPV 評価、目次ナビゲーター＆ビジュアルフラグメントビルダー',
      en: 'Release · Clinical DDI & Transporter Lab, CMC Salt/Co-Crystal & ICH Q1A Forced Degradation, Phase II PoC Sample Size & PoS/eNPV Calculator, Sticky Section TOC & Visual Fragment Builder',
    },
    summary: {
      zh: '面向临床 DDI 安全申报、固态 CMC 处方开发、Phase II 临床概念验证与商业估值以及全平台交互效率四大核心升级：新增「临床 DDI（药物-药物相互作用）与转运体风险实验室」，模拟五大 CYP 酶可逆抑制/时间依赖性失活 (TDI/MBI)/诱导、P-gp/BCRP/OATP1B1 转运体及 6 类经典合并用药（咪达唑仑、他汀、华法林、奥美拉唑 PPI、伊曲康唑、利福平）AUC 变化倍数与 FDA 临床试验触发判定；上线「CMC 盐型/共晶筛选、FaSSIF 食物效应溶出曲线与 ICH Q1A 强制降解实验室」，筛选 10 种药用反离子并警示亚硝胺/磺酸酯基因毒，绘制 pH 1.2–6.8 及空腹/餐后 45 分钟溶出曲线与 5 类强制降解热图；推出「Phase II PoC 样本量计算、生物标志物分层与项目 PoS / eNPV 评估器」，支持双臂 RCT / 单臂 Simon 切换及实时调节阳性率、检出力与峰值销售，输出入组/筛选人数、Phase I→NDA 瀑布及 Bear/Base/Bull 净现值，并自动同步至 Pre-IND 申报书；新增「长页面悬浮科研目录导航（支持 4 大分组与关键词搜索）」与「分子探索器可视化药化片段拼装器（4 大药化策略、Undo/Redo 与实时差值对比）」。',
      ja: '臨床DDI評価・固体CMC・Phase II PoC/eNPV・UI操作性の4大アップグレードを実施：FDA基準の主要5種CYP（可逆/TDI/誘導）・P-gp/BCRP/OATP1B1・6種併用薬AUC倍率シミュレーター、10種カウンターイオン選定とpH/FaSSIF/FeSSIF溶出曲線・ICH Q1A強制分解マップ、バイオマーカー層別化対応のPhase II症例数計算＆Phase I→NDA PoSウォーターフォール・rNPV/eNPV評価（Pre-IND自動同期）、さらに長大画面向けの検索付きスティッキー目次ナビとUndo/Redo対応ビジュアルフラグメントビルダーを搭載しました。',
      en: 'Delivered four major translational, CMC, commercial valuation, and UX upgrades: launched the Clinical DDI & Transporter Risk Simulator (5 CYPs with FDA R1/TDI-MBI/induction, P-gp/BCRP/OATP1B1 transporters, PPI gastric pH sensitivity, and 6 clinical co-medication AUC fold-change scenarios); added the CMC Salt/Co-Crystal Screening, FaSSIF/FeSSIF Dissolution & ICH Q1A Forced Degradation Lab (10 ranked counter-ions with ICH M7/nitrosamine alerts, biorelevant dissolution SVG profile, and 5-pathway stress vulnerability table); introduced the interactive Phase II PoC Sample Size, Biomarker Stratification & PoS/eNPV Calculator (Two-Arm RCT / Single-Arm Simon, live power/prevalence/sales sliders, Phase I→NDA PoS waterfall, Bear/Base/Bull rNPV, auto-synced into Pre-IND dossiers); and upgraded platform ergonomics with a collapsible Sticky Section TOC Navigator with keyword filtering plus a categorized Visual MedChem Fragment Builder with Undo/Redo and live property deltas.',
    },
    highlights: {
      zh: [
        '临床 DDI 与转运体风险实验室（ClinicalDdiLabCard）：评估五大 CYP 抑制/TDI/诱导、P-gp/BCRP/OATP1B1、PPI 抑酸剂吸收影响及 6 类合并用药 AUC 倍数矩阵。',
        'CMC 盐型/共晶、FaSSIF 溶出与强制降解（SaltFormulationDegradationCard）：10 种药用反离子 ΔpKa 排序与 ICH M7 警示、pH 1.2–6.8/FaSSIF/FeSSIF 溶出 SVG 图及 ICH Q1A 降解评估。',
        'Phase II PoC 样本量与 PoS/eNPV 计算器（Phase2TrialPosEnpvCard）：实时调节阳性率、CDx 灵敏度、检验效能与峰值销售，联动靶点遗传学输出 LOA 瀑布与 rNPV 情景估值，自动写入 Pre-IND。',
        '悬浮分组科研目录（SectionTocNavigator）+ 可视化药化片段拼装器（VisualFragmentBuilderCard）：关键词秒跳长页面模块，点击挂载 12 种经典药化片段并支持 Undo/Redo 与实时 ΔMW/ΔLogS 对比。',
      ],
      ja: [
        '臨床DDI＆トランスポーターラボ（ClinicalDdiLabCard）：5種CYP阻害/TDI/誘導、P-gp/BCRP/OATP1B1、PPI影響および6種併用薬AUC倍率を評価。',
        'CMC塩型・溶出・強制分解（SaltFormulationDegradationCard）：10種反イオンΔpKa評価、FaSSIF/FeSSIF溶出曲線SVG、ICH Q1Aストレス分解マップを実装。',
        'Phase II 症例数＆PoS/eNPV（Phase2TrialPosEnpvCard）：バイオマーカー陽性率・検出力スライダーで登録数/スクリーニング数・LOA・rNPVをリアルタイム算出。',
        'スティッキー目次ナビ（SectionTocNavigator）＆ビジュアルフラグメントビルダー（VisualFragmentBuilderCard）：検索付きジャンプとUndo/Redo対応のクリック置換基付与を搭載。',
      ],
      en: [
        'Clinical DDI & Transporter Lab (ClinicalDdiLabCard): FDA R1, TDI/MBI, PXR/AhR induction across 5 CYPs, P-gp/BCRP/OATP1B1 transporters, PPI pH sensitivity, and filterable 6-drug AUC fold-change matrix.',
        'CMC Salt/Co-Crystal & Forced Degradation Lab (SaltFormulationDegradationCard): 10 ranked pharmaceutical counter-ions with ICH M7/nitrosamine alerts, pH/FaSSIF/FeSSIF dissolution SVG, and ICH Q1A degradation map.',
        'Phase II PoC Sample Size & PoS/eNPV Calculator (Phase2TrialPosEnpvCard): Interactive RCT/Single-Arm sizing, CDx screen-fail calculation, genetics-calibrated Phase I→NDA PoS waterfall, and Bear/Base/Bull eNPV auto-synced to Pre-IND.',
        'Sticky Section TOC Navigator & Visual Fragment Builder: 4-group searchable sticky outline for long dashboards plus 12 categorized click-to-attach MedChem fragments with Undo/Redo and live property deltas.',
      ],
    },
    changes: [
      {
        kind: 'added',
        module: 'Clinical DDI Lab',
        text: {
          zh: '新增五大 CYP（3A4/2D6/2C9/2C19/1A2）抑制/TDI/诱导、三大转运体（P-gp/BCRP/OATP1B1）及 6 类合并用药 AUC 变化倍数模拟。',
          ja: '5種CYP阻害/TDI/誘導、3種トランスポーター、6種併用薬AUC倍率シミュレーターを追加。',
          en: 'Added 5-CYP inhibition/TDI/induction, P-gp/BCRP/OATP1B1 transporter risk, and 6-drug clinical co-medication AUC fold-change matrix.',
        },
      },
      {
        kind: 'added',
        module: 'Solid-State CMC',
        text: {
          zh: '上线 10 种反离子盐型/共晶 ΔpKa 筛选、pH 1.2–6.8/FaSSIF/FeSSIF 45 分钟溶出曲线与 ICH Q1A 五路径强制降解热图。',
          ja: '10種塩/共結晶ΔpKaスクリーニング、FaSSIF/FeSSIF溶出曲線、ICH Q1A強制分解マップを実装。',
          en: 'Launched 10-counter-ion salt/co-crystal ΔpKa screening, biorelevant pH/FaSSIF/FeSSIF dissolution curve, and 5-stress ICH Q1A forced degradation map.',
        },
      },
      {
        kind: 'added',
        module: 'Phase II PoC & eNPV',
        text: {
          zh: '推出交互式 Phase II 生物标志物分层样本量、Phase I→NDA PoS 瀑布与 Bear/Base/Bull rNPV/eNPV 商业估值器，并同步写入 Pre-IND 申报书。',
          ja: 'インタラクティブPhase II症例数計算・PoSウォーターフォール・rNPV/eNPV評価を追加しPre-INDへ自動同期。',
          en: 'Added interactive Phase II biomarker-stratified sample size calculator, Phase I→NDA PoS waterfall, and Bear/Base/Bull eNPV valuation auto-synced to Pre-IND dossiers.',
        },
      },
      {
        kind: 'enhanced',
        module: 'Explorer & Navigation UX',
        text: {
          zh: '上线悬浮可搜索科研模块目录导航（SectionTocNavigator）与支持 Undo/Redo 及实时差值预览的分子可视化片段拼装器。',
          ja: '検索付きスティッキー目次ナビとUndo/Redo・リアルタイム差分対応ビジュアルフラグメントビルダーを追加。',
          en: 'Added collapsible searchable Sticky Section TOC Navigator for long dashboards and categorized Visual MedChem Fragment Builder with Undo/Redo and live deltas.',
        },
      },
    ],
    modules: [
      'Clinical DDI & Transporters',
      'Salt/Co-Crystal & ICH Q1A Degradation',
      'Phase II PoC & PoS/eNPV',
      'Sticky Section TOC & Visual Fragment Builder',
    ],
  },
  {
    version: 'v1.18.0',
    date: '2026-12-14',
    timestamp: '2026-12-14 16:05 PST',
    releaseType: 'Minor',
    category: 'science',
    tag: {
      zh: '共价弹头反应动力学实验室、靶点内源毒性与器官表达图谱、100 ns MD 动力学 3D 轨迹回放、投委会 6 页立项演示简报',
      ja: '共有結合弾頭キネティクスラボ、オンターゲット毒性＆臓器発現アトラス、100 ns MD 3D 軌跡再生、6 スライド意思決定ブリーフィング',
      en: 'Covalent Warhead Kinetics Lab, On-Target Safety & Organ Expression Atlas, 100 ns MD 3D Trajectory Playback & 6-Slide Executive Go/No-Go Briefing Deck',
    },
    summary: {
      zh: '围绕共价/可逆共价抑制剂设计、靶点机制性内源毒性审计、100 ns 动态结合稳定性与投委会立项评审交付四大核心升级：新增「共价弹头反应动力学（k_inact / K_I）与可逆共价设计实验室」，定量计算非共价亲和力 K_I、共价失活速率 k_inact、二级效率 k_inact/K_I、GSH 半衰期与蛋白质组选择性，对比 6 类经典弹头并绘制 0–48h 靶点占有率曲线，支持在分子探索器中一键替换弹头至母核；推出「靶点内源毒性、8 大人体器官表达图谱与人类遗传学证据」模块，整合 GTEx 风格器官表达热力条、gnomAD LoF 约束 (pLI)、GWAS 因果分级与机制性临床不良反应监测方案，并自动写入 Pre-IND 申报书第 8 节；在 3D 分子对接工作室上线「100 ns 分子动力学（MD）结合稳定性模拟与 3D 轨迹回放」，支持 Play/Pause 与 0–100 ns 时间轴拖动实时驱动配体热运动与口袋呼吸，并输出 RMSD 演化曲线、MM-GBSA 结合自由能及残基存续率；全新上线「6 页投委会 / Pre-IND 立项汇报简报弹窗」，一键汇总全平台核心干实验数据并支持导出 Markdown 与打印/存为 PDF。',
      ja: '共有結合弾頭キネティクス、オンターゲット安全性・ヒト臓器発現アトラス、100 ns MD 3D 軌跡再生、および 6 スライド意思決定ブリーフィングの 4 大機能を追加：6 種弾頭の k_inact/K_I・GSH 半減期・0–48h 標的占有率曲線＆ワンクリック弾頭置換、主要 8 臓器発現ヒートバーと gnomAD pLI/GWAS 因果証拠（Pre-IND 第 8 節へ自動同期）、3D ドッキング上での 0–100 ns MD 再生・RMSD 曲線・残基相互作用持続率、そして全ドライラボ指標を 6 スライドに集約して Markdown 出力・PDF 印刷できる意思決定デッキを実装しました。',
      en: 'Delivered four major upgrades spanning covalent kinetics, target-mechanism safety, molecular dynamics stability, and executive decision briefings: launched the Covalent Warhead Kinetics (k_inact / K_I) & Reversible-Covalent Lab (evaluating 6 clinical warheads, GSH t½, proteome selectivity, 0–48h target occupancy with protein turnover, and 1-click warhead swapping in Molecular Explorer); added the On-Target Safety, 8-Organ Expression Atlas & Human Genetic Evidence module (GTEx-style organ heatbars, gnomAD pLI, GWAS causal tiering, clinical AE monitoring plan, and automatic sync to Pre-IND Section 8); integrated 100 ns Molecular Dynamics (MD) Stability & Interactive 3D Trajectory Playback directly into 3D Docking (Play/Pause/Scrub 0–100 ns with ligand thermal motion, pocket breathing, RMSD curve, MM-GBSA ΔG, and residue occupancy bars); and built a 6-Slide Executive Go/No-Go Briefing Deck modal aggregating all dry-lab stages with Markdown export and Print/Save PDF support.',
    },
    highlights: {
      zh: [
        '共价弹头反应动力学实验室（CovalentWarheadLabCard）：量化 K_I、k_inact、k_inact/K_I、GSH 半衰期与选择性评分，对比 6 类共价/可逆共价弹头，绘制 0–48h 靶点占有率曲线并支持一键弹头替换。',
        '靶点内源毒性与器官表达图谱（OnTargetSafetyCard）：可视化 8 大人体器官表达热力条、gnomAD pLI 与 GWAS 遗传因果分级、机制性不良反应监测表，自动写入 Pre-IND 第 8 节。',
        '100 ns 分子动力学（MD）3D 轨迹回放（MolecularDocking3DView）：Play/Pause 与 0–100 ns 进度条联动 3D 配体热运动与口袋呼吸，实时绘制 RMSD (Å) 曲线与残基相互作用存续率。',
        '投委会 6 页立项演示简报（ExecutiveBriefingDeckModal）：跨预测分析与 AI 自动发现一键唤起 6 页全屏决策演示卡，支持键盘翻页、导出 Markdown 与打印/存为 PDF。',
      ],
      ja: [
        '共有結合弾頭キネティクスラボ（CovalentWarheadLabCard）：K_I・k_inact・k_inact/K_I・GSH 半減期を定量化し、6 種弾頭比較、0–48h 占有率曲線、ワンクリック弾頭置換に対応。',
        'オンターゲット安全性＆8 臓器発現アトラス（OnTargetSafetyCard）：臓器別発現ヒートバー、gnomAD pLI、GWAS 因果証拠と臨床モニタリング計画を Pre-IND 第 8 節へ自動同期。',
        '100 ns MD 安定性＆3D 軌跡再生（MolecularDocking3DView）：0–100 ns スライダー＆再生で 3D 揺らぎを可視化し、RMSD 曲線・MM-GBSA ΔG・残基占有率を表示。',
        '6 スライド意思決定ブリーフィング（ExecutiveBriefingDeckModal）：全解析結果を 6 スライドに自動集約し、Markdown 出力と PDF 印刷をサポート。',
      ],
      en: [
        'Covalent Warhead Kinetics Lab (CovalentWarheadLabCard): quantifies K_I, k_inact, k_inact/K_I, GSH t½, and selectivity across 6 warheads with 0–48h turnover occupancy curves and 1-click scaffold warhead swapping.',
        'On-Target Safety & Organ Expression Atlas (OnTargetSafetyCard): profiles 8 human organs, gnomAD pLI, GWAS causal genetics, and mechanism AE monitoring plans, auto-synced to Pre-IND Section 8.',
        '100 ns MD Stability & 3D Trajectory Playback (MolecularDocking3DView): Play/Pause/Scrub 0–100 ns trajectory animating 3D ligand motion and pocket breathing with RMSD curve, MM-GBSA ΔG, and residue occupancy.',
        '6-Slide Executive Go/No-Go Briefing Deck (ExecutiveBriefingDeckModal): 1-click boardroom presentation synthesizing target genetics, FTO, safety, BCS/Process CMC, PopPK/IND Gantt, and Go/No-Go verdict with Markdown & PDF export.',
      ],
    },
    modules: ['Covalent Warhead Lab', 'On-Target Safety Atlas', '100 ns MD 3D Trajectory', 'Executive Briefing Deck'],
    changes: [
      {
        kind: 'added',
        module: 'Covalent Warhead Lab',
        text: {
          zh: '新增 CovalentWarheadLabCard 与 evaluateCovalentWarheadKinetics / swapWarheadInSmiles 引擎，支持 6 类共价/可逆共价弹头反应性动力学分析与一键母核弹头替换。',
          ja: 'CovalentWarheadLabCard および共有結合弾頭キネティクス／置換エンジンを追加。',
          en: 'Added CovalentWarheadLabCard with k_inact/K_I kinetics, 0–48h occupancy curves, and 1-click warhead swapping.',
        },
      },
      {
        kind: 'added',
        module: 'On-Target Safety Atlas',
        text: {
          zh: '新增 OnTargetSafetyCard 与 evaluateOnTargetSafetyProfile，整合 8 大器官表达热力条、gnomAD pLI 与 GWAS 证据并自动写入 Pre-IND 第 8 节。',
          ja: 'OnTargetSafetyCard を追加し、8 臓器発現・pLI・GWAS 根拠を Pre-IND 第 8 節へ自動連携。',
          en: 'Added OnTargetSafetyCard profiling 8-organ expression, gnomAD pLI, GWAS tiering, and Pre-IND Section 8 sync.',
        },
      },
      {
        kind: 'enhanced',
        module: '100 ns MD 3D Trajectory',
        text: {
          zh: '升级 MolecularDocking3DView，新增 0–100 ns 分子动力学轨迹回放、3D 配体热运动/口袋呼吸联动、RMSD 曲线与残基相互作用存续率。',
          ja: 'MolecularDocking3DView に 0–100 ns MD 軌跡再生、RMSD 曲線、残基持続率を追加。',
          en: 'Upgraded MolecularDocking3DView with interactive 0–100 ns MD trajectory playback, RMSD curve, and residue occupancy bars.',
        },
      },
      {
        kind: 'added',
        module: 'Executive Briefing Deck',
        text: {
          zh: '新增 6 页全屏 ExecutiveBriefingDeckModal，支持从预测分析与 AI 自动发现一键开启立项汇报演示并导出 Markdown / PDF。',
          ja: '6 スライド形式の ExecutiveBriefingDeckModal を追加し、Markdown 出力・PDF 印刷に対応。',
          en: 'Added 6-slide ExecutiveBriefingDeckModal accessible from Predictions and AI Discovery with Markdown and Print/PDF export.',
        },
      },
    ],
  },
  {
    version: 'v1.17.0',
    date: '2026-12-14',
    timestamp: '2026-12-14 05:35 PST',
    releaseType: 'Minor',
    category: 'science',
    tag: {
      zh: '手性立体化学与阻转异构分析、IND 28 天 GLP 毒理与甘特图预算、2D 原子点击画板 / 3D 双配体叠合与药效团球体、百级分子 vHTS 筛选漏斗与化学空间地图',
      ja: '立体化学・キラル＆アトロプ異性体解析、IND 28 日 GLP 毒性＆ガント予算、2D 原子クリック編集＆3D 二重リガンド重畳/ファーマコフォア、vHTS ファネル＆ケミカルスペース図',
      en: 'Stereochemistry & Atropisomer Lab, IND 28-Day GLP Tox & Gantt Planner, 2D Atom Click-Editor + 3D Dual-Ligand Overlay/Pharmacophores & Batch vHTS Funnel + Chemical Space Map',
    },
    summary: {
      zh: '面向成药性手性合规、IND 申报立项预算、所见即所得的 2D/3D 结构改构与早研百级虚拟筛选推出四大核心升级：新增「手性立体化学审计与对映体 (R/S) / 阻转异构分析器」，自动识别已指定/未指定手性中心、E/Z 异构与受阻联芳基阻转能垒分级，预测优映体活性比、体内手性翻转风险并对比单一对映体 vs 外消旋体 vs 非手性改构策略；推出「临床前 IND 28 天 GLP 毒理与关键路径甘特图预算规划器」，预测大鼠与非啮齿类 NOAEL 及 FDA HED 安全倍数，评估 Ames/光毒/DILI/hERG/骨髓抑制五维毒理风险并自动生成 12–18 个月关键路径甘特图与预算（同步写入 Pre-IND 申报书第 7 节）；将分子探索器 2D 结构画布升级为「交互式原子点击编辑画板」（直接点击任意原子替换元素、嫁接基团或删除端基原子并支持撤销），同步在 3D 分子对接工作室上线「双配体 3D 叠合 + 药效团特征球体 (HBD/HBA/芳环/疏水)」与实时 RMSD/重合率遥测；在研究工作台新增「百级分子 vHTS 虚拟筛选漏斗与 2D 化学空间骨架聚类散点图」，支持内置 120 分子六大母核库或最多 300 条自定义 SMILES 逐级过滤，一键导入工作台或加入全局 Pin 对比。',
      ja: '立体化学キラル評価・IND 申請 GLP 毒性＆予算・対話型 2D/3D 構造編集・大規模 vHTS スクリーニングの 4 大機能を追加：立体中心・E/Z・軸不斉回転障壁と単一エナンチオマー戦略を解析する「立体化学ラボ」、ラット/非げっ歯類 28 日 NOAEL・5 臓器毒性マトリクス・12–18 ヶ月 IND ガント＆予算を自動生成し Pre-IND 第 7 節へ同期する「IND GLP 毒性＆ガント計画」、2D 構造の任意原子クリック改変ツールバー＆3D ドッキング二重リガンド重畳/ファーマコフォア球体、さらに 120 化合物基準庫（最大 300 独自 SMILES）を 5 段階選別して 2D ケミカルスペース図を描画する「vHTS ファネル」を実装しました。',
      en: 'Delivered four medicinal chemistry, IND toxicology, interactive 2D/3D editing, and virtual screening upgrades: launched the Stereochemistry, Chiral Switch & Atropisomer Lab (auditing chiral centers, E/Z bonds, biaryl rotational barriers, Eudysmic Ratio, in vivo racemization risk, and Single Enantiomer vs Racemate vs Achiral strategies); built the IND-Enabling 28-Day GLP Toxicology, Critical-Path Gantt & Budget Planner (predicting Rat & Non-Rodent NOAEL, FDA HED safety margin, 5-endpoint organ hazards, and a 12–18 month schedule & $K budget auto-synced into Pre-IND Section 7); added a Clickable 2D Atom Editor in Molecular Explorer plus 3D Dual-Ligand Ghost Overlay & Pharmacophore Feature Spheres with live RMSD/Overlap HUD in 3D Docking; and built a 5-stage Batch Virtual HTS Funnel & 2D Chemical Space Scaffold Map (120-compound curated library or up to 300 custom SMILES) with 1-click Workspace import and Pin-to-Compare.',
    },
    highlights: {
      zh: [
        '手性立体化学与阻转异构分析器（StereochemistryLabCard）：检测手性中心、潜手性位点、E/Z 异构与受阻联芳基阻转分级（Class 1/2/3），输出优映体活性比、体内消旋风险及 Chiral Switch 三策略对比。',
        'IND 28 天 GLP 毒理与 PCC → IND 关键路径甘特图（IndGlpToxGanttCard）：预测大鼠/比格犬或食蟹猴 NOAEL、HED 首剂安全倍数、Ames/光毒/DILI/hERG/骨髓抑制矩阵与分阶段预算（$K），并自动写入 Pre-IND 申报书第 7 节。',
        '2D 原子点击改构画板 + 3D 双配体叠合与药效团球体（Molecule2DViewer / MolecularExplorer / MolecularDocking3DView）：支持点击任意原子替换元素（C/N/O/F/Cl/S）、嫁接常用基团或删除端基原子；3D 对接支持双配体半透明叠合、HBD/HBA/芳环/疏水球体及 RMSD/重合率遥测。',
        '百级分子 vHTS 虚拟筛选漏斗与 2D 化学空间聚类图（VhtsFunnelCard）：内置 120 分子六大母核库并支持粘贴最多 300 条自定义 SMILES，5 级漏斗过滤后绘制 PC1/PC2 化学空间骨架散点图，支持一键导入工作台或 Pin 对比。',
      ],
      ja: [
        '立体化学・キラル＆アトロプ異性体ラボ（StereochemistryLabCard）：キラル中心・E/Z・軸不斉障壁を検出し、Eudysmic Ratio・ラセミ化リスク・Chiral Switch 3 戦略を比較。',
        'IND 28 日 GLP 毒性＆ガント計画（IndGlpToxGanttCard）：ラット/非げっ歯類 NOAEL、HED 安全マージン、5 臓器毒性マトリクス、12–18 ヶ月日程＆予算 ($K) を算出し Pre-IND 第 7 節へ自動連携。',
        '2D 原子クリック改変＆3D 二重リガンド重畳・ファーマコフォア球体：2D 構造上で直接原子置換/置換基付加/末端削除を実行し、3D ドッキング上で比較リガンド重畳と RMSD・一致率を可視化。',
        'vHTS 仮想スクリーニングファネル＆2D ケミカルスペース図（VhtsFunnelCard）：120 化合物基準庫（または独自最大 300 件）を 5 段階選別し、骨格クラスタ別 Top ヒットをワンクリック導入・Pin 比較。',
      ],
      en: [
        'Stereochemistry, Chiral Switch & Atropisomer Lab (StereochemistryLabCard): audits tetrahedral stereocenters, E/Z double bonds, Class 1–3 atropisomer barriers, Eudysmic Ratio, racemization risk, and 3 chiral development strategies.',
        'IND-Enabling 28-Day GLP Tox & Critical-Path Gantt Planner (IndGlpToxGanttCard): models Rat & Non-Rodent NOAEL, FDA HED safety margin, 5 organ-toxicity endpoints, and an itemized 12–18 month PCC → IND Gantt schedule & budget auto-synced to Pre-IND Section 7.',
        'Interactive 2D Atom Click-Editor + 3D Dual-Ligand Overlay & Pharmacophore Spheres: click any atom on the 2D canvas to swap elements, attach substituents, or delete leaf atoms; superimpose a second docked conformer and toggle 3D HBD/HBA/Aromatic/Hydrophobic spheres with live RMSD and overlap metrics.',
        'Batch vHTS Screening Funnel & 2D Chemical Space Scaffold Map (VhtsFunnelCard): screens 120 curated 6-scaffold compounds (or up to 300 pasted SMILES) through a 5-stage funnel, plots an interactive PC1/PC2 cluster map, and offers 1-click Workspace import and Pin-to-Compare.',
      ],
    },
    modules: ['Stereochemistry Lab', 'IND GLP Tox & Gantt', '2D Atom Editor & 3D Overlay', 'vHTS Funnel & ChemSpace'],
    changes: [
      {
        kind: 'added',
        module: 'Stereochemistry Lab',
        text: {
          zh: '新增 StereochemistryLabCard 与 analyzeStereochemistry 引擎，实现手性中心审计、阻转异构分级、优映体比估算与 Chiral Switch 策略对比。',
          ja: 'StereochemistryLabCard と analyzeStereochemistry を追加し、キラル中心監査・アトロプ異性体分類・Chiral Switch 戦略比較を実装。',
          en: 'Added StereochemistryLabCard and analyzeStereochemistry for chiral center auditing, atropisomer classification, and Chiral Switch strategy comparison.',
        },
      },
      {
        kind: 'added',
        module: 'IND GLP Tox & Gantt',
        text: {
          zh: '新增 IndGlpToxGanttCard 与 simulateIndGlpToxAndGantt 引擎，提供 28 天 GLP 毒理 NOAEL、五维器官毒性矩阵与 PCC → IND 甘特图预算，并自动写入 Pre-IND 第 7 节。',
          ja: 'IndGlpToxGanttCard と simulateIndGlpToxAndGantt を追加し、28 日 GLP NOAEL・5 臓器毒性・PCC→IND ガント予算を Pre-IND 第 7 節へ統合。',
          en: 'Added IndGlpToxGanttCard and simulateIndGlpToxAndGantt for 28-day GLP NOAEL, 5-endpoint organ hazards, PCC-to-IND Gantt budgeting, and Pre-IND Section 7 sync.',
        },
      },
      {
        kind: 'enhanced',
        module: '2D Atom Editor & 3D Overlay',
        text: {
          zh: '升级 Molecule2DViewer、MolecularExplorer 与 MolecularDocking3DView，新增 2D 原子点击改构画板、3D 双配体半透明叠合、药效团球体与 RMSD/重合率遥测。',
          ja: 'Molecule2DViewer・MolecularExplorer・MolecularDocking3DView を拡張し、2D 原子クリック改変、3D 二重リガンド重畳、ファーマコフォア球体、RMSD 指標を追加。',
          en: 'Upgraded Molecule2DViewer, MolecularExplorer, and MolecularDocking3DView with clickable 2D atom mutations, 3D dual-ligand overlay, pharmacophore spheres, and alignment telemetry.',
        },
      },
      {
        kind: 'added',
        module: 'vHTS Funnel & ChemSpace',
        text: {
          zh: '在研究工作台新增 VhtsFunnelCard，支持 120 分子基准库及 ≤300 自定义 SMILES 的 5 级筛选漏斗、2D 化学空间聚类图与一键导入/Pin 对比。',
          ja: 'ワークスペースに VhtsFunnelCard を追加し、120 化合物基準庫および最大 300 独自 SMILES の 5 段階選別、2D ケミカルスペース図、ワンクリック導入・Pin 比較を実現。',
          en: 'Added VhtsFunnelCard to ResearchWorkspace for 5-stage vHTS screening (120 curated or up to 300 custom SMILES), interactive 2D chemical-space cluster mapping, and 1-click import/pin.',
        },
      },
    ],
  },
  {
    version: 'v1.16.0',
    date: '2026-12-13',
    timestamp: '2026-12-13 18:05 PST',
    releaseType: 'Minor',
    category: 'science',
    tag: {
      zh: '实时 PubChem FTO 专利撞库扫描、Phase I 群体药代 (PopPK) 剂量爬坡模拟、工艺放大/PMI/CRO 合成报价单及跨页面对比抽屉',
      ja: 'PubChem リアルタイム FTO 特許衝突スキャン・Phase I 集団薬物動態 (PopPK) 用量漸増・プロセス化学 PMI/CRO RFQ・グローバル比較ドロワー',
      en: 'Live PubChem FTO Patent Scanner, Phase I PopPK Monte Carlo Dose Escalation, Process Chem PMI/CRO RFQ & Global Pin-to-Compare Drawer',
    },
    summary: {
      zh: '围绕专利新颖性核查、I 期临床剂量爬坡与伴随诊断、工艺化学放大/外包合成落地及长页面信息减负推出四大核心升级：新增后端受限白名单代理 POST /api/external/fto-scan 与「实时专利新颖性与 FTO 撞库扫描器」，直连 PubChem 2D 相似检索并按 Tanimoto 划分为绿灯/近邻/高撞库三档，支持一键「去撞库骨架跃迁」替代；推出「Phase I 临床剂量爬坡与群体药代 (PopPK) 蒙特卡洛模拟器」，模拟 N=100 虚拟受试者（可选 15% CYP 慢代谢亚群）在 BOIN / 3+3 设计下的 P5/P50/P95 暴露置信带、5 队列 IC90 覆盖率与 DLT 风险、自动推荐 RP2D 及伴随诊断入组方案（同步写入 Pre-IND 申报书第 6 节）；上线「工艺化学放大路线、绿色化学 PMI 与 CRO 合成报价单 (RFQ) 生成器」，输出 3–5 步放大路线、总收率、PMI 指标、1g 交付与 10kg GMP 成本区间，一键导出标准 CRO 询价单（Markdown / JSON）；推出全局右下角「Pin 跨页并排对比抽屉（最多 4 分子）」以及「按研发阶段聚焦预设（全览 / Hit / Lead / PCC）与章节快速跳转目录」。',
      ja: '特許 FTO 検証・Phase I 臨床用量漸増＆PopPK・プロセス化学/CRO 見積り・ワークスペース UX 改善の 4 大機能を実装：PubChem 2D 類似検索プロキシ（POST /api/external/fto-scan）とワンクリック骨格ホッピング回避提案、N=100 仮想被験者（CYP 遅延代謝サブグループ切替・BOIN/3+3・P5/P50/P95 暴露バンド・RP2D・CDx 計画、Pre-IND 第 6 節自動出力）、3–5 工程スケールアップ合成ルート＆PMI 指標＆1g/10kg GMP 原価＆CRO 見積依頼書（MD/JSON）、および全ページ共通の「Pin 並列比較ドロワー（最大 4 分子）」とステージ別プリセット/セクションジャンプ目次を追加しました。',
      en: 'Delivered four translational IP, Phase I clinical, process CMC, and workspace UX upgrades: launched a rate-limited PubChem 2D similarity proxy (POST /api/external/fto-scan) and Live FTO Patent Collision Scanner with GREEN_LIGHT/NEAR_NEIGHBOR/HIGH_COLLISION classification plus 1-click De-Collision Scaffold Hops; built a Phase I Dose Escalation (BOIN / 3+3) & PopPK Monte Carlo Simulator (N=100 virtual patients, toggleable 15% CYP poor metabolizers, P5/P50/P95 SVG exposure bands, auto-selected RP2D, and CDx/PD biomarker plan auto-synced into Pre-IND Section 6); added a Process Chemistry Scale-Up Route, PMI Green Metrics, 10kg GMP CoG ($/kg) & CRO Synthesis RFQ Generator (.md/.json export); and introduced a global Pin-to-Compare Drawer (up to 4 molecules with 2D diffs & metric winners) plus Discovery Stage Presets (Full/Hit/Lead/PCC) and Quick Section Jump TOC.',
    },
    highlights: {
      zh: [
        '实时专利新颖性与 FTO 撞库扫描器（POST /api/external/fto-scan / FtoPatentScannerCard）：通过 HTTPS 白名单代理调用 PubChem 2D 相似检索（异常时自动回退内置已上市药库），分级预警撞库风险并一键切换去撞库骨架跃迁结构。',
        'Phase I 临床剂量爬坡与群体药代 (PopPK) 蒙特卡洛模拟器（PopPkPhase1Card）：支持 BOIN / 3+3 设计与 15% CYP3A4/2D6 慢代谢亚群开关，绘制 0–24h P5/P50/P95 暴露置信带与 IC90 线，自动推演 5 队列 RP2D 与伴随诊断策略，并写入 Pre-IND 申报书第 6 节。',
        '工艺化学放大路线、PMI 绿色指标与 CRO 合成询价单生成器（ProcessChemRfqCard）：评估 3–5 步放大反应、总收率、PMI、1g 交付报价与 10kg GMP 成本区间，一键预览并下载标准 CRO RFQ（Markdown / JSON）。',
        '全局跨页面 Pin 对比抽屉与阶段聚焦导航（PinCompareDrawer / PredictionDashboard / DiscoveryAutopilotView）：支持在分子探索、性质预测、AI 自动发现中一键 Pin 最多 4 个分子，随时打开并排 2D 与多维指标对比抽屉并推入云端管线；新增 Hit / Lead / PCC 阶段预设与章节快速跳转目录。',
      ],
      ja: [
        'PubChem リアルタイム FTO 特許衝突スキャン（FtoPatentScannerCard）：類似度閾値で既知化合物をスキャンし、衝突回避の骨格ホッピング代替案をワンクリック適用。',
        'Phase I 用量漸増＆PopPK モンテカルロシミュレーター（PopPkPhase1Card）：BOIN/3+3 設計・CYP 遅延代謝サブグループ・P5–P95 暴露バンド・RP2D・CDx 戦略を解析し Pre-IND 第 6 節へ自動連携。',
        'プロセス化学ルート・PMI・CRO 見積依頼書（ProcessChemRfqCard）：3–5 工程収率、PMI、1g CRO 見積、10kg GMP コストを算出し Markdown/JSON RFQ を即時出力。',
        'グローバル Pin 並列比較ドロワー＆ステージプリセット（PinCompareDrawer）：最大 4 分子を横断ピン留めして 2D 構造と指標を比較し、Hit/Lead/PCC ステージ切替と目次ジャンプで長大画面を整理。',
      ],
      en: [
        'Live PubChem FTO Patent Collision Scanner (POST /api/external/fto-scan, FtoPatentScannerCard): queries allowlisted PubChem 2D similarity with graceful fallback, classifies patent collision tiers, and offers 1-click De-Collision Scaffold Hops.',
        'Phase I Dose Escalation & PopPK Monte Carlo Simulator (PopPkPhase1Card): simulates N=100 virtual subjects across BOIN vs 3+3 designs and 15% CYP PM subgroups, plots 0–24h P5/P50/P95 exposure bands vs IC90, selects RP2D + CDx plan, and enriches Pre-IND Section 6.',
        'Process Chemistry Scale-Up Route, PMI Green Metrics & CRO RFQ Generator (ProcessChemRfqCard): generates 3–5 step scale-up chemistry, overall yield, PMI, 1g CRO quote, 10kg GMP CoG ($/kg), and 1-click Markdown/JSON CRO RFQs.',
        'Global Pin-to-Compare Drawer & Stage-Focused Navigation (PinCompareDrawer, PredictionDashboard, DiscoveryAutopilotView): pin up to 4 molecules across views for side-by-side 2D/metric comparison and pipeline promotion, plus Full/Hit/Lead/PCC stage presets and quick jump TOCs.',
      ],
    },
    modules: ['Live FTO Patent Scanner', 'Phase I PopPK Simulator', 'Process Chem & CRO RFQ', 'Pin-to-Compare & Stage Focus'],
    changes: [
      {
        kind: 'added',
        module: 'Live FTO Patent Scanner',
        text: {
          zh: '新增 POST /api/external/fto-scan 白名单代理与 FtoPatentScannerCard，实现 PubChem 2D 撞库分级扫描与一键去撞库骨架跃迁。',
          ja: 'POST /api/external/fto-scan プロキシと FtoPatentScannerCard を追加し、PubChem 2D 衝突スキャンと骨格ホッピング回避を実現。',
          en: 'Added hardened POST /api/external/fto-scan proxy and FtoPatentScannerCard for live PubChem 2D FTO scanning and 1-click scaffold hops.',
        },
      },
      {
        kind: 'added',
        module: 'Phase I PopPK Simulator',
        text: {
          zh: '新增 PopPkPhase1Card（BOIN/3+3、CYP 慢代谢开关、P5–P95 暴露带、5 队列 RP2D 与 CDx 计划），并自动写入 Pre-IND 申报书第 6 节。',
          ja: 'PopPkPhase1Card（BOIN/3+3、CYP PM 切替、P5–P95 バンド、RP2D、CDx）を追加し Pre-IND 第 6 節へ自動反映。',
          en: 'Added PopPkPhase1Card (BOIN/3+3, CYP PM toggle, P5–P95 bands, 5-cohort RP2D & CDx plan) with automatic Pre-IND Section 6 export.',
        },
      },
      {
        kind: 'added',
        module: 'Process Chem & CRO RFQ',
        text: {
          zh: '新增 ProcessChemRfqCard，提供 3–5 步工艺放大路线、PMI 绿色指标、10kg GMP 成本评估及 Markdown/JSON CRO 合成询价单导出。',
          ja: 'ProcessChemRfqCard を追加し、スケールアップ工程・PMI・10kg GMP 原価と Markdown/JSON 形式の CRO RFQ 出力に対応。',
          en: 'Added ProcessChemRfqCard with 3–5 step scale-up routes, PMI green metrics, 10kg GMP CoG estimation, and Markdown/JSON CRO RFQ exports.',
        },
      },
      {
        kind: 'enhanced',
        module: 'Pin-to-Compare & Stage Focus',
        text: {
          zh: '新增全局 PinCompareDrawer 跨页 4 分子并排对比抽屉，并在预测仪表板与 AI 自动发现页加入阶段聚焦预设（Hit/Lead/PCC）与章节快速跳转目录。',
          ja: 'グローバル PinCompareDrawer（最大 4 分子並列比較）と、予測/AI 発見画面のステージプリセット＆目次ジャンプナビを追加。',
          en: 'Added global PinCompareDrawer (up to 4 pinned molecules) alongside Hit/Lead/PCC stage presets and quick section jump TOCs.',
        },
      },
    ],
  },
  {
    version: 'v1.15.0',
    date: '2026-12-13',
    timestamp: '2026-12-13 16:20 PST',
    releaseType: 'Minor',
    category: 'science',
    tag: {
      zh: '交互式 SAR 基团即时改构、耐药突变与近缘亚型实验室、BCS/CMC 制剂处方引擎及云端研发管线协作空间',
      ja: 'インタラクティブ SAR 改変ワークベンチ・臨床耐性変異＆パラログ選択性・BCS/CMC 製剤処方・クラウドパイプラインボード',
      en: 'Interactive SAR R-Group Workbench, Resistance & Paralog Lab, BCS/CMC Formulation Advisor & Cloud Program Pipeline Board',
    },
    summary: {
      zh: '围绕药物化学改构、耐药克服、药学制剂落地与跨设备团队研发协同推出四大核心升级：在分子探索器上线「交互式 SAR 基团即时改构工作台」（8 类经典药物化学转换，一键并排对比 2D 结构与 ΔMPO / ΔhERG / ΔLogS / ΔLogD7.4 / ΔFIH 剂量变化），并在多轮自主进化中支持任意轮次（R1/R2/R3）一键采纳；推出「临床耐药突变扫描与近缘亚型选择性实验室」，量化 Gatekeeper / Solvent-Front 突变的 ΔΔG 与 IC50 耐药倍数及同源亚型选择性窗口；上线「BCS 生物药剂学分类与 CMC 制剂处方策略引擎」，模拟 FaSSIF 空腹 vs FeSSIF 餐后肠液溶出曲线并基于 ΔpKa ≥ 2 推荐成盐/共晶配体与 ASD 增溶处方（同步写入 Pre-IND 申报书）；新增 Firestore 云端同步的「研发管线协作空间与 Go / Hold / Kill 决策看板」，支持 Hit → Lead → PCC → Pre-IND 阶段推进、评审备注与同系列 SAR 决策对比矩阵。',
      ja: 'メドケム構造改変・耐性克服・製剤処方設計・クラウド開発パイプライン管理の 4 大機能を実装：分子探索に「インタラクティブ SAR 置換基ライブ改変ワークベンチ」を搭載し、マルチラウンド進化でも R1/R2/R3 の任意ラウンド採用に対応。さらに「臨床耐性変異＆近縁パラログ選択性ラボ」、「BCS I–IV 分類＆FaSSIF/FeSSIF 溶出・塩/ASD 製剤処方エンジン（Pre-IND 自動反映）」、および Firestore 同期対応の「創薬パイプライン＆Go/Hold/Kill 意思決定ボード」を新設しました。',
      en: 'Delivered four translational MedChem, CMC, and collaborative pipeline upgrades: launched the Interactive SAR R-Group Live Workbench in Molecular Explorer (8 clickable MedChem transforms with side-by-side 2D structure diff and live ΔMPO/ΔhERG/ΔLogS/ΔLogD7.4/ΔFIH Dose telemetry) plus per-round R1/R2/R3 adoption in Lead Evolution; added a Clinical Resistance Mutation & Paralog Isoform Selectivity Lab (Gatekeeper/Solvent-Front ΔΔG, IC50 fold-shift, paralog safety windows, and rescue directives); built a BCS Biopharmaceutics & CMC Formulation Strategy Advisor (BCS I–IV, FaSSIF/FeSSIF SVG dissolution kinetics, ΔpKa ≥ 2 salt/cocrystal screening, ASD/SEDDS oral F% uplift, auto-synced into Pre-IND Markdown dossiers); and deployed a Firestore-backed Cloud Program Pipeline & Go/Hold/Kill Decision Board (/programCandidates with hardened security rules).',
    },
    highlights: {
      zh: [
        '交互式 SAR 基团即时改构工作台与多轮任选采纳（SarRGroupWorkbenchCard / LeadEvolutionPanel）：8 类常用药物化学改构（-F、-CF₃、吡啶/嘧啶、吗啉、环丙基、氧杂环丁烷、噁二唑），实时并排呈现 2D 结构对比与 ΔMPO / ΔhERG / ΔLogD7.4 / ΔFIH 剂量变化，同时支持在 R0→R3 自主进化中采纳任意一轮分子。',
        '临床耐药突变扫描与近缘亚型选择性实验室（ResistanceAndParalogLabCard）：针对 EGFR/KRAS/WEE1/GCK 及任意新发现靶点预测 Gatekeeper / Solvent-Front 突变的 ΔΔG 结合退化与 IC50 耐药倍数，评估近缘同源亚型选择性窗口并输出抗耐药改构策略。',
        'BCS 生物药剂学分类与 CMC 制剂处方策略引擎（BcsFormulationCard）：计算 FDA 剂量数 Do 判定 BCS I–IV，绘制 FaSSIF（空腹）vs FeSSIF（餐后）双曲线溶出图与食物效应倍数，按 ΔpKa ≥ 2 推荐成盐/共晶与 ASD/纳米晶增溶处方，并自动写入 Pre-IND 申报书第 5 节。',
        '云端研发管线协作空间与 Go / Hold / Kill 决策看板（ProgramPipelineCard / Firestore /programCandidates）：支持一键将活跃先导分子推入 Hit → Lead → PCC → Pre-IND 管线，流转阶段、打标 Go/Hold/Kill、保存团队评审意见并生成多维 SAR 决策对比矩阵（强化 Firestore 安全规则已部署）。',
      ],
      ja: [
        'インタラクティブ SAR 置換基ライブ改変＆任意ラウンド採用：8 種類のメドケム変換を 2D 構造比較と ΔMPO/ΔhERG/ΔFIH 用量付きで即時検証。',
        '臨床耐性変異＆近縁パラログ選択性ラボ：Gatekeeper/Solvent-Front 変異の ΔΔG・IC50 耐性倍率と近縁アイソフォーム選択性ウィンドウを解析。',
        'BCS 分類＆CMC 製剤処方エンジン：Do 値に基づく BCS I–IV 判定、FaSSIF/FeSSIF 溶出曲線、ΔpKa ≥ 2 塩/共結晶と ASD 処方による経口 F% 改善を予測し Pre-IND に自動出力。',
        'クラウド創薬パイプライン＆Go/Hold/Kill 意思決定ボード：Firestore /programCandidates 同期対応のステージ管理（Hit→Lead→PCC→Pre-IND）と SAR 比較マトリクスを実装。',
      ],
      en: [
        'Interactive SAR R-Group Live Workbench & Any-Round Evolution Adoption (SarRGroupWorkbenchCard, LeadEvolutionPanel): 8 clickable MedChem transforms with side-by-side 2D diffs and live ΔMPO/ΔhERG/ΔLogD7.4/ΔFIH Dose telemetry, plus R1/R2/R3 adoption buttons.',
        'Clinical Resistance Mutation & Paralog Isoform Selectivity Lab (ResistanceAndParalogLabCard): evaluates Gatekeeper/Solvent-Front/Allosteric ΔΔG loss, IC50 fold-shift, paralog selectivity fold windows, and mutant-rescuing MedChem directives.',
        'BCS Biopharmaceutics & CMC Formulation Strategy Advisor (BcsFormulationCard): computes FDA Dose Number (Do) for BCS I–IV classification, plots FaSSIF vs FeSSIF dissolution curves, recommends ΔpKa ≥ 2 salts/cocrystals & enabling ASD/SEDDS formulations, and enriches Pre-IND Markdown exports.',
        'Cloud Program Pipeline & Go/Hold/Kill Decision Board (ProgramPipelineCard, Firestore /programCandidates): tracks Hit → Lead → PCC → Pre-IND progression, Go/Hold/Kill votes, review notes, and SAR decision matrices backed by hardened Firestore rules.',
      ],
    },
    modules: ['SAR Live Workbench', 'Resistance & Paralog Lab', 'BCS & CMC Formulation', 'Cloud Program Pipeline'],
    changes: [
      {
        kind: 'added',
        module: 'SAR Live Workbench',
        text: {
          zh: '新增 SarRGroupWorkbenchCard 与多轮进化 R1/R2/R3 任意轮次采纳按钮，实现点击式基团改构与 2D/KPI 实时差值对比。',
          ja: 'SarRGroupWorkbenchCard と R1/R2/R3 任意ラウンド採用機能を追加し、2D 構造と KPI 差分の即時比較を実現。',
          en: 'Added SarRGroupWorkbenchCard and per-round R1/R2/R3 evolution adoption for instant 2D structure diffs and ΔMPO/ΔhERG/ΔFIH telemetry.',
        },
      },
      {
        kind: 'added',
        module: 'Resistance & Paralog Lab',
        text: {
          zh: '新增 ResistanceAndParalogLabCard，在性质预测与 AI 新药发现中同步评估临床耐药突变 ΔΔG、耐药倍数与近缘亚型选择性。',
          ja: 'ResistanceAndParalogLabCard を追加し、予測ダッシュボードと AI 新薬発見で耐性変異 ΔΔG とパラログ選択性を評価。',
          en: 'Added ResistanceAndParalogLabCard across Predictions and AI Discovery for acquired resistance ΔΔG, IC50 fold-shift, and paralog selectivity.',
        },
      },
      {
        kind: 'added',
        module: 'BCS & CMC Formulation',
        text: {
          zh: '新增 BcsFormulationCard 并将 BCS/盐型/ASD 制剂策略自动注入 Pre-IND 申报书导出。',
          ja: 'BcsFormulationCard を追加し、BCS・塩・ASD 製剤戦略を Pre-IND Markdown 出力へ自動連携。',
          en: 'Added BcsFormulationCard with FaSSIF/FeSSIF dissolution curves, ΔpKa salt screening, and automatic Pre-IND CMC dossier integration.',
        },
      },
      {
        kind: 'added',
        module: 'Cloud Program Pipeline',
        text: {
          zh: '新增 /programCandidates 云端 Firestore 集合与强化安全规则，以及 ProgramPipelineCard（Hit→Lead→PCC→Pre-IND 协作看板与 SAR 决策矩阵）。',
          ja: 'Firestore /programCandidates コレクションと強化ルール、および ProgramPipelineCard（ステージ管理＆SAR 意思決定マトリクス）を追加。',
          en: 'Added Firestore /programCandidates collection with hardened Eight-Pillar security rules and ProgramPipelineCard for Hit→Lead→PCC→Pre-IND collaboration.',
        },
      },
    ],
  },
  {
    version: 'v1.14.0',
    date: '2026-12-13',
    timestamp: '2026-12-13 09:55 PST',
    releaseType: 'Minor',
    category: 'science',
    tag: {
      zh: '缺陷驱动多轮自主进化、ClinicalTrials.gov v2 临床竞品与 Pre-IND 包、PROTAC/ADC 新模态及联合用药/湿实验回测看板',
      ja: '欠陥駆動マルチラウンド進化・ClinicalTrials.gov v2＆Pre-IND・PROTAC/ADC 次世代モダリティ・併用シナジー＆実測パリティ検証',
      en: 'Multi-Round Lead Evolution, ClinicalTrials.gov v2 & Pre-IND Pack, PROTAC/ADC Modality Lab & Combo/Wet-Lab Parity Benchmark',
    },
    summary: {
      zh: '面向药企临床前立项与前沿多模态研发需求，正式推出四大深度科研升级：在 AI 新药发现中上线「缺陷驱动多轮自主先导进化（R0 → R3）」闭环，自动诊断头号分子的脱靶/FIH 剂量/TPP 瓶颈，驱动服务端 Gemini 药物化学家执行 3 轮定向进化并绘制 MPO 与 SafetyScreen-8 收敛曲线（支持一键采纳最优进化分子）；新增白名单加固的 ClinicalTrials.gov API v2 实时临床管线代理，同步输出全球 Phase I/II/III 竞品进展及可下载打印的 Pre-IND 立项汇报与 Markush 核心专利摘要；推出「前沿新模态干实验工坊」，支持 PROTAC（Warhead + Linker + CRBN/VHL E3，AbbVie MPS、三元协同 α、DC50/Dmax 与钟形 Hook 效应曲线）与 ADC 载荷-连接子（DAR 2/4/8、旁观者效应、血浆半衰期与治疗指数）评估；在性质预测新增「联合用药协同/DDI/QTc 冲突评估器」与「批量湿实验 CSV 拟合回测看板（R² / RMSE / Spearman ρ / ±0.5 log 帕里蒂散点图）」。',
      ja: '前臨床候補選定と次世代モダリティ創薬へ向けた 4 大アップグレードを実装：AI 新薬発見に「欠陥駆動マルチラウンド自律リード進化（R0→R3）」を搭載し、ボトルネック自動診断から 3 ラウンド標的改変・収束曲線・ワンクリック採用までを完結。ホワイトリスト保護の ClinicalTrials.gov v2 連携により競合臨床パイプライン取得と Pre-IND／Markush 特許要約の Markdown/PDF 出力を実現。さらに bRo5 PROTAC（三者複合体 α・DC50・ベル型 Hook 曲線・AbbVie MPS）と ADC（DAR・バイスタンダー・血漿 t½・TI）を評価する「次世代モダリティ・ドライラボ」、および標準治療薬との「併用シナジー＆DDI/QTc 競合チェッカー」と「一括ウェットラボ CSV パリティ散布図（R²/RMSE/Spearman ρ）」を追加しました。',
      en: 'Delivered four industrial-grade preclinical and next-generation modality upgrades: added Defect-Driven Multi-Round Autonomous Lead Evolution (R0 → R3) inside AI Discovery Autopilot with automated bottleneck diagnosis, server-verified Gemini medicinal chemistry iterations (POST /api/discovery/evolve), SVG convergence charts, and 1-click analog adoption; added an allowlisted ClinicalTrials.gov API v2 proxy (GET /api/external/trials) and printable Pre-IND / Markush IP Claim Dossier exporter across both AI Discovery and Research Reports; launched a Next-Gen Modality Dry-Lab evaluating PROTAC degraders (CRBN/VHL E3 + Linker assembly, AbbVie MPS bRo5 score, cooperativity α, DC50/Dmax, and bell-shaped Hook-Effect SVG curve) and ADC Payload-Linkers (DAR 2/4/8, bystander score, plasma t½, lysosomal release, and ADC TI); and added a Combination Therapy Synergy & CYP3A4/QTc Clash Checker plus a Batch Wet-Lab CSV Parity Benchmark (R², RMSE, MAE, Spearman ρ, ±0.5 log parity scatter plot) in PredictionDashboard.',
    },
    highlights: {
      zh: [
        '缺陷驱动多轮自主先导进化（POST /api/discovery/evolve / LeadEvolutionPanel）：自动诊断 hERG/SafetyScreen-8、FIH 高剂量、CNS LogD7.4 与 TPP 瓶颈，驱动 3 轮定向改构并展示 R0→R3 MPO 与脱靶洁净度收敛曲线，支持一键采纳最优进化分子。',
        'ClinicalTrials.gov v2 实时竞品管线与 Pre-IND / Markush 申报包（GET /api/external/trials / ClinicalTrialsPreIndCard）：白名单直连 ClinicalTrials.gov v2 统计 Phase I/II/III 试验分布，一键导出 Pre-IND 汇报与核心骨架 Markush 权利要求摘要（.md / 打印 PDF）。',
        'PROTAC 蛋白降解剂与 ADC 载荷-连接子干实验工坊（ModalityLabCard）：支持 CRBN/VHL + 4 类 Linker 组装 PROTAC，预测 AbbVie MPS、α 协同因子、DC50/Dmax 与钟形 Hook 效应曲线；并支持 GGFG/Val-Cit/SMCC + DAR 2/4/8 ADC 旁观者与治疗指数评估。',
        '联合用药协同/毒理冲突评估与批量湿实验 CSV 回测看板（ComboAndBenchmarkCard）：配对 Olaparib、Sotorasib、Osimertinib、Donepezil、Metformin 量化 Bliss 协同度与 CYP3A4/QTc 冲突，并支持批量 CSV 实测 IC50/LogS/hERG 一键计算 R²、RMSE、Spearman ρ 与 ±0.5 log 拟合散点图。',
      ],
      ja: [
        '欠陥駆動マルチラウンド自律リード進化（POST /api/discovery/evolve / LeadEvolutionPanel）：ボトルネック自動診断から R1→R3 改変・収束曲線描画・ワンクリック採用までを統合。',
        'ClinicalTrials.gov v2 競合臨床検索＆Pre-IND/Markush 出力（GET /api/external/trials / ClinicalTrialsPreIndCard）：リアルタイム臨床フェーズ分布表示と Pre-IND・特許草案の Markdown/PDF 出力に対応。',
        'PROTAC＆ADC 次世代モダリティ工坊（ModalityLabCard）：bRo5 AbbVie MPS・協調係数 α・ベル型 Hook 曲線および ADC バイスタンダー/DAR/TI 評価を搭載。',
        '併用シナジー＆一括ウェットラボ CSV パリティ検証（ComboAndBenchmarkCard）：標準治療薬との併用 DDI/QTc 評価と実測 CSV の R²/RMSE/Spearman ρ 散布図を実装。',
      ],
      en: [
        'Defect-Driven Multi-Round Autonomous Lead Evolution (POST /api/discovery/evolve, LeadEvolutionPanel): diagnoses off-target, FIH dose, and TPP liabilities, runs 3 server-verified MedChem evolution rounds with R0→R3 convergence curves, and supports 1-click best-analog adoption.',
        'Live ClinicalTrials.gov v2 Pipeline Intelligence & Pre-IND / Markush Exporter (GET /api/external/trials, ClinicalTrialsPreIndCard): fetches real Phase I/II/III competitor trials via allowlisted ClinicalTrials.gov v2 and exports structured Pre-IND & Markush patent claim drafts (.md / Print PDF).',
        'PROTAC Degrader & ADC Payload-Linker Modality Lab (ModalityLabCard): evaluates CRBN/VHL PROTAC bRo5 AbbVie MPS, cooperativity α, DC50/Dmax, and bell-shaped Hook-Effect curves alongside ADC DAR 2/4/8 bystander effect, plasma half-life, and therapeutic index.',
        'Combination Synergy/DDI Checker & Batch Wet-Lab CSV Parity Benchmark (ComboAndBenchmarkCard): evaluates Standard-of-Care combination synergy vs CYP3A4/QTc clash and computes R², RMSE, Spearman ρ, and ±0.5 log parity scatter plots from batch experimental CSVs.',
      ],
    },
    modules: ['Multi-Round Evolution', 'ClinicalTrials & Pre-IND', 'PROTAC & ADC Lab', 'Combo & Wet-Lab Parity'],
    changes: [
      {
        kind: 'added',
        module: 'Multi-Round Evolution',
        text: {
          zh: '新增 POST /api/discovery/evolve 与 LeadEvolutionPanel，实现基于瓶颈自动诊断的 R0→R3 多轮 AI 定向先导进化、收敛曲线与一键采纳。',
          ja: 'POST /api/discovery/evolve と LeadEvolutionPanel を追加し、R0→R3 自律リード進化と収束曲線・採用フローを実装。',
          en: 'Added POST /api/discovery/evolve and LeadEvolutionPanel for bottleneck-driven R0→R3 autonomous lead evolution with convergence curves and 1-click adoption.',
        },
      },
      {
        kind: 'added',
        module: 'ClinicalTrials & Pre-IND',
        text: {
          zh: '新增白名单加固的 GET /api/external/trials（ClinicalTrials.gov v2）与 ClinicalTrialsPreIndCard，提供全球临床分期竞品表与 Pre-IND/Markush 导出。',
          ja: 'ホワイトリスト保護の GET /api/external/trials と ClinicalTrialsPreIndCard を追加し、臨床競合一覧と Pre-IND/Markush 出力を実装。',
          en: 'Added allowlisted GET /api/external/trials (ClinicalTrials.gov v2) and ClinicalTrialsPreIndCard for global trial tracking and Pre-IND/Markush export.',
        },
      },
      {
        kind: 'added',
        module: 'PROTAC & ADC Lab',
        text: {
          zh: '新增 ModalityLabCard，覆盖 PROTAC（CRBN/VHL + 4 类 Linker、AbbVie MPS、α、Hook 效应曲线）与 ADC（GGFG/Val-Cit/SMCC + DAR 2/4/8）。',
          ja: 'ModalityLabCard を追加し、PROTAC（AbbVie MPS・Hook 効果曲線）と ADC（DAR・バイスタンダー・TI）評価を実装。',
          en: 'Added ModalityLabCard for PROTAC bRo5/Hook-Effect kinetics and ADC Payload-Linker DAR/bystander/TI evaluation.',
        },
      },
      {
        kind: 'added',
        module: 'Combo & Wet-Lab Parity',
        text: {
          zh: '新增 ComboAndBenchmarkCard，提供标准疗法联合用药协同/DDI/QTc 评估及批量湿实验 CSV 的 R²/RMSE/Spearman ρ 拟合散点图。',
          ja: 'ComboAndBenchmarkCard を追加し、併用療法シナジー/DDI 評価と一括実測 CSV のパリティ散布図を実装。',
          en: 'Added ComboAndBenchmarkCard with Standard-of-Care combination synergy/DDI checking and batch wet-lab CSV parity scatter plots.',
        },
      },
    ],
  },
  {
    version: 'v1.13.0',
    date: '2026-12-13',
    timestamp: '2026-12-13 09:20 PST',
    releaseType: 'Minor',
    category: 'science',
    tag: {
      zh: '历史版本 · 端到端全自动新药发现与干实验驾驶舱：疾病自动掘靶、De Novo 专利新颖分子生成、自动先导优化与 8 靶点脱靶安全/逆合成路线',
      ja: '過去バージョン · エンドツーエンド自律創薬＆ドライラボ操縦室：疾患自動標的探索・De Novo 新規設計＆FTO・自動最適化・8 標的オフターゲット安全性＆逆合成',
      en: 'Archive · End-to-End AI Discovery Autopilot: Automated Target Discovery, De Novo Novel Drugs + FTO, Automated Dry-Lab Optimization & Off-Target SafetyScreen-8',
    },
    summary: {
      zh: '正式推出「AI 自动发现（AI Discovery Autopilot）」端到端新药发现与全自动干实验驾驶舱，打通从疾病描述到临床前 Go/No-Go 候选立项包的完整无人值守科研流水线：输入任意疾病、适应症或通路即可联动实时 Open Targets Platform GraphQL + UniProtKB + Gemini AI 自动挖掘并排序 4 个可成药人类蛋白靶点；围绕选定靶点一键触发全新靶向小分子 De Novo 分子生成，在服务端逐一执行化学合法性校验、PAINS/SA 过滤与 18 个上市对照药 Morgan Tanimoto 专利自由实施（FTO）新颖度核查；一键串联全套干实验（ESOL/Tox21/pKa-LogD7.4/hERG-CYP-P-gp/3D 对接与 AF3 ipTM/突变耐药/FIH 剂量与 TI/TPP 6 维门控）并自动执行第 1 轮 R-基团与 CYP 代谢软点结构优化输出优化前后量化增量；同步推出 8 靶点虚拟脱靶安全面板（SafetyScreen-8：hERG、5-HT2B、BSEP、Nav1.5、Cav1.2、CYP3A4、D2R、M1）与逆合成路线/商业砌块/成本估算卡片，并在性质预测仪表盘同步上线。',
      ja: '疾患名から前臨床 Go/No-Go 候補提案までを一気通貫で自動実行する「AI 自律創薬（AI Discovery Autopilot）」操縦室を新設しました：疾患・適応症を入力すると、Open Targets Platform GraphQL・UniProtKB・Gemini AI が連携し 4 つの創薬可能標的を自動探索・ランキング。選択標的へ向けた De Novo 新規小分子生成とサーバー側 SMILES 化学検証・18 承認薬に対する FTO 特許新規性チェックを実施します。さらに ESOL・Tox21・pKa/LogD7.4・hERG/CYP/P-gp・3D ドッキング/AF3・変異耐性・FIH 用量・TPP 6 項目を含む全ドライラボ検証と第 1 ラウンド自動リード最適化（前後デルタ表示）をワンクリック完結し、8 標的オフターゲット安全性（SafetyScreen-8）＆逆合成ルート/コスト評価カードを自律創薬画面と予測ダッシュボード双方へ搭載しました。',
      en: 'Launched the end-to-end AI Discovery Autopilot cockpit connecting disease biology directly to an executive preclinical Go/No-Go dossier: enter any disease, indication, or pathway (or pick curated presets) to query live Open Targets Platform GraphQL + UniProtKB + Gemini AI and rank 4 druggable human protein targets; run De Novo novel targeted drug design with server-side SMILES chemical verification, canonical deduplication, PAINS/SA filtering, and deterministic Morgan Tanimoto FTO patent novelty against 18 approved reference drugs; execute a 1-click 5-stage automated dry-lab battery (ESOL, Tox21, pKa/LogD7.4, hERG/CYP/P-gp, 3D Docking & AF3 ipTM, Mutational Resistance, FIH Human Dose & TI, TPP 6-Gate) plus an automatic Stage-4 R-group & CYP soft-spot optimization round with quantified Before → After deltas; and added a reusable 8-target virtual Off-Target SafetyScreen-8 (hERG, 5-HT2B, BSEP, Nav1.5, Cav1.2, CYP3A4, D2R, M1) & Retrosynthetic Route / Building-Block Cost card in both AI Discovery and Prediction Dashboard.',
    },
    highlights: {
      zh: [
        '疾病驱动全自动潜靶挖掘（POST /api/discovery/targets）：实时查询 Open Targets Platform GraphQL 与 UniProtKB 真实蛋白序列/功能注释，结合 Gemini AI 输出 4 个可成药候选靶点（可成药评分、证据评分、口袋类型、竞争格局与作用机制）。',
        '全新靶向药 De Novo 设计与 FTO 专利新颖度核查（POST /api/discovery/denovo）：Gemini 生成候选分子后在服务端强制校验化学合法性、去重规范 SMILES、评估 SA/PAINS 并计算对比 18 款已上市对照药的 1 − max Tanimoto 专利新颖度分级。',
        '5 阶段一键全自动干实验流水线与立项决策报告（DiscoveryAutopilotView）：自动串联掘靶 → De Novo + FTO → 全套干实验电池 → 自动先导改构对比（Before → After）→ 脱靶安全/逆合成/Go-No-Go 报告，并支持一键载入完整工作台与一键归档至研究历史。',
        '8 靶点虚拟脱靶安全面板（SafetyScreen-8）与逆合成可行性评估（OffTargetSynthesisCard）：覆盖 hERG、5-HT2B、BSEP、Nav1.5、Cav1.2、CYP3A4、D2R、M1 的 IC50 与风险分级，并输出分步逆合成路线、总收率、商业砌块可得性与 $/g 成本估算，在 AI 自动发现与性质预测双视图可用。',
      ],
      ja: [
        '疾患駆動の自動標的探索（POST /api/discovery/targets）：Open Targets GraphQL・UniProtKB 実配列・Gemini AI を連携し、4 つの創薬標的候補（Druggability・根拠スコア・ポケット型・競合状況）をランキング。',
        'De Novo 新規標的薬設計＆FTO 特許新規性検証（POST /api/discovery/denovo）：サーバー側 SMILES 化学検証・重複排除・SA/PAINS 評価・18 承認薬との Tanimoto FTO 新規性判定を自動実行。',
        '5 段階ワンクリック自律ドライラボ＆経営 Go/No-Go 提案（DiscoveryAutopilotView）：標的探索から全ドライラボ解析・自動構造最適化（改善デルタ表示）・ワンクリック作業台読込・研究履歴保存までを統合。',
        '8 標的オフターゲット安全性（SafetyScreen-8）＆逆合成コスト評価（OffTargetSynthesisCard）：hERG・5-HT2B・BSEP・Nav1.5・Cav1.2・CYP3A4・D2R・M1 の予測と合成工程/収率/市販原料/コスト試算を自律発見と予測画面へ実装。',
      ],
      en: [
        'Disease-Driven Automated Target Discovery (POST /api/discovery/targets): combines live Open Targets Platform GraphQL, UniProtKB sequences/annotations, and Gemini AI to rank 4 druggable human protein targets with Druggability, Evidence, Pocket Type, and competitive landscape.',
        'De Novo Novel Drug Design & FTO Patent Novelty Verification (POST /api/discovery/denovo): server-side chemical SMILES validation, canonical deduplication, PAINS/SA scoring, and deterministic 1 − max Tanimoto FTO novelty against 18 approved drugs.',
        '1-Click 5-Stage Automated Dry-Lab Autopilot & Go/No-Go Dossier (DiscoveryAutopilotView): chains Target Discovery → De Novo + FTO → Full Dry-Lab Battery → Automatic Lead Optimization Round (Before → After deltas) → Off-Target/Synthesis/Executive Dossier with 1-click Load into Workspace & Save to History.',
        'Off-Target SafetyScreen-8 & Retrosynthetic Feasibility Card (OffTargetSynthesisCard): profiles 8 key preclinical safety targets (hERG, 5-HT2B, BSEP, Nav1.5, Cav1.2, CYP3A4, D2R, M1) alongside step-by-step synthesis routes, yield, commercial building blocks, and $/g cost in both Discovery Autopilot and Predictions.',
      ],
    },
    modules: ['AI Target Discovery', 'De Novo + FTO Novelty', 'Dry-Lab Autopilot', 'SafetyScreen-8 & Retro'],
    changes: [
      {
        kind: 'added',
        module: 'AI Target Discovery',
        text: {
          zh: '新增白名单加固的 Open Targets GraphQL 与 UniProtKB 实时富集接口及 POST /api/discovery/targets，支持疾病/适应症自动挖掘与靶点排序。',
          ja: 'ホワイトリスト保護の Open Targets GraphQL・UniProtKB 連携と POST /api/discovery/targets を追加し、疾患別の自動標的探索を実現。',
          en: 'Added allowlisted Open Targets GraphQL and UniProtKB enrichment plus POST /api/discovery/targets for automated disease-driven target discovery.',
        },
      },
      {
        kind: 'added',
        module: 'De Novo + FTO Novelty',
        text: {
          zh: '新增 POST /api/discovery/denovo 与 discoveryEngine.ts，完成服务端 SMILES 合法性校验、规范去重、PAINS/SA 筛查与 18 款对照药 FTO 专利新颖度核查。',
          ja: 'POST /api/discovery/denovo と discoveryEngine.ts を追加し、サーバー側 SMILES 検証・SA/PAINS 評価・18 承認薬 FTO 新規性チェックを実装。',
          en: 'Added POST /api/discovery/denovo and discoveryEngine.ts for server-verified De Novo SMILES generation, PAINS/SA checks, and 18-drug FTO novelty scoring.',
        },
      },
      {
        kind: 'added',
        module: 'Dry-Lab Autopilot',
        text: {
          zh: '上线独立「AI 自动发现」视图（DiscoveryAutopilotView），实现 5 阶段一键全自动干实验、自动先导改构对比、Go/No-Go 立项报告及一键载入完整工作台/保存历史。',
          ja: '専用「AI 自律創薬」ビュー（DiscoveryAutopilotView）を新設し、5 段階自律ドライラボ・自動リード最適化・Go/No-Go 提案・作業台読込＆履歴保存を統合。',
          en: 'Launched DiscoveryAutopilotView with a 5-stage 1-click automated dry-lab workflow, automatic lead optimization deltas, Go/No-Go dossier, and 1-click Workspace/History handoff.',
        },
      },
      {
        kind: 'added',
        module: 'SafetyScreen-8 & Retro',
        text: {
          zh: '新增 8 靶点虚拟脱靶安全（SafetyScreen-8）与逆合成可行性/成本估算卡片（OffTargetSynthesisCard），同步挂载于 AI 自动发现与性质预测仪表盘，并修复芳香氮环 pKa 正则误判。',
          ja: '8 標的オフターゲット安全性＆逆合成ルート評価カード（OffTargetSynthesisCard）を自律発見・予測両画面へ搭載し、芳香族窒素環の pKa 誤判定を修正。',
          en: 'Added reusable OffTargetSynthesisCard (SafetyScreen-8 + retrosynthetic route & cost) in both Discovery Autopilot and PredictionDashboard, and fixed aromatic nitrogen pKa regex classification.',
        },
      },
    ],
  },
  {
    version: 'v1.12.0',
    date: '2026-12-13',
    timestamp: '2026-12-13 08:45 PST',
    releaseType: 'Minor',
    category: 'platform',
    tag: {
      zh: '历史版本 · 按需懒加载与 Cmd/Ctrl+K 命令面板、pKa/LogD7.4 跨物种 PK、FIH AI 锚定闭环与接口限流加固',
      ja: '過去バージョン · ルート遅延読込＆Cmd/Ctrl+K コマンドパレット・pKa/LogD7.4 種間PK・FIH AI連携ループ・レート制限強化',
      en: 'Archive · Route Code Splitting & Cmd/Ctrl+K Palette, pKa/LogD7.4 Allometric PK, FIH AI Grounding & API Rate Limiting',
    },
    summary: {
      zh: '围绕前端性能与高频导航体验、端到端候选分子与 AI 推理闭环、物理化学 pKa/LogD7.4 与跨物种 PK 外推及生产级安全审计运维完成四大全面升级：为 3D 对接、历史、平台、产品档案与访问审计模块启用 React.lazy 按需分包加载，在性质预测仪表盘新增 5 组领域子标签分屏并上线全局 Cmd/Ctrl+K 快捷命令面板；将 FIH 人体日剂量、治疗指数（TI）及生理 pH 7.4 LogD7.4/电离状态全面注入 Gemini 科研报告与多轮对话，同时在分子探索器改构条与 ChEMBL 文献行新增“一键加入候选队列”直达闭环；推出生理 pH 7.4 电离剖面（pKa / pH 1–12 LogD 曲线）与鼠/犬→人体异速生长 PK 对照模块；在后端启用按 IP 滑动窗口限流与 iframe 兼容安全响应头，并在访问审计台上线自定义异常阈值与经校验的 JSON 快照导出/恢复。',
      ja: 'パフォーマンス・AI根拠連携・物性/種間PK・運用セキュリティの4大アップグレードを実装：3Dドッキング等の重量画面をReact.lazy分割し、予測ダッシュボードの5領域サブタブとグローバルCmd/Ctrl+Kコマンドパレットを導入。FIH推定用量・TI・LogD7.4をGeminiレポート/チャットへ自動注入し、フラグメント改変とChEMBL行から候補キューへのワンクリック追加ループを完成。Henderson-Hasselbalch式によるpH 1–12 LogD曲線＆マウス・ラット・イヌ・ヒト種間アロメトリーPKカードを追加。さらにサーバー側のIP単位スライディングウィンドウ制限、安全レスポンスヘッダ、異常閾値カスタマイズ＆JSONスナップショット出力/復元を実装しました。',
      en: 'Delivered four comprehensive upgrades across frontend performance & navigation, FIH/pKa AI grounding & candidate loops, physiological ionization & allometric PK, and production security ops: enabled React.lazy route code-splitting for heavy secondary views (Three.js 3D Docking, History, Platform, Product, Auth/Audit), added 5 grouped domain sub-tabs in PredictionDashboard, and launched a global Cmd/Ctrl+K Quick Command Palette; injected FIH human dose, TI, and pH 7.4 LogD7.4 ionization telemetry into Gemini Reports & Chat while adding 1-click Add-to-Candidates from both the Fragment Sketcher and live ChEMBL rows; introduced a pKa/LogD7.4 (pH 1–12 SVG curve) & Mouse/Rat/Dog→Human allometric PK card; and hardened the server with per-IP sliding-window rate limiting, iframe-safe security headers, customizable anomaly thresholds, and validated JSON audit snapshot export/restore.',
    },
    highlights: {
      zh: [
        '性能与体验全面提速（App / TopBar / CommandPaletteModal / PredictionDashboard）：Three.js 3D 对接等 5 个重型模块采用 React.lazy 按需分包，性质预测仪表盘支持 5 组领域子标签聚焦切换，新增全局 Cmd/Ctrl+K 快捷命令面板一键检索模块、靶点与当前候选分子。',
        'FIH 剂量与 pKa/LogD7.4 全链路 AI 锚定与一键入队闭环（server.ts / MolecularExplorer / ChemblBioactivityCard）：服务端将预计 QD/BID 人体剂量、FIH 起始剂量、TI 与 LogD7.4 实时注入 Gemini 报告与问答上下文，探索器片段改构与 ChEMBL 文献活性行均可一键加入当前候选队列重排。',
        '生理 pH 7.4 电离（pKa / LogD7.4）与跨物种 PK 异速生长外推（pkaAllometryAndRateLimit.ts / PkaLogDAllometryCard）：输出酸碱基团 pKa、pH 1–12 LogD 分布曲线及小鼠/大鼠/比格犬→人体 CL、Vd、t½、口服 F% 与等效剂量对照表。',
        '生产级接口限流、安全头与审计快照运维（server.ts / AuthAndAuditView）：按 IP 滑动窗口限流保护 AI（12次/分）、外部库（30次/分）与日志写入（60次/分），追加安全响应头，并在审计台支持自定义 5 分钟突发/多 IP 告警阈值及 1 MB 严格校验 JSON 快照导出与离线恢复。',
      ],
      ja: [
        '遅延ロード・予測サブタブ・Cmd/Ctrl+K コマンドパレット：重量画面のコード分割、5 領域サブタブ切替、モジュール/標的/候補の即時検索ジャンプを実現。',
        'FIH 用量・LogD7.4 の AI コンテキスト統合＆候補追加ループ：Gemini 報告/対話へ FIH/TI/LogD7.4 を自動連携し、フラグメント改変と ChEMBL 行から 1 クリック候補追加に対応。',
        '生理 pH 7.4 イオン化（pKa / LogD7.4）＆ 種間 PK スケーリング：pH 1–12 LogD SVG 曲線とマウス・ラット・イヌ・ヒトのアロメトリー PK 表を追加。',
        'IP 単位レート制限・安全ヘッダ・監査スナップショット運用：AI/外部DB/監査APIへのスライディングウィンドウ制限と異常閾値調整・JSON スナップショット入出力を実装。',
      ],
      en: [
        'Code Splitting, Domain Sub-Tabs & Cmd/Ctrl+K Command Palette (App, TopBar, PredictionDashboard): lazy-loaded heavy routes (Three.js 3D Docking, History, Platform, Product, Auth), grouped PredictionDashboard into 5 domain sub-tabs, and added global Cmd/Ctrl+K search across views, targets, and candidates.',
        'FIH & pKa/LogD7.4 AI Grounding + 1-Click Candidate Loop (server.ts, MolecularExplorer, ChemblBioactivityCard): grounded Gemini reports and chat with FIH QD/BID dose, TI, and LogD7.4, and added 1-click Add-to-Candidates in Fragment Sketcher and ChEMBL rows.',
        'Physiological pH 7.4 Ionization (pKa/LogD7.4) & Cross-Species Allometric PK (pkaAllometryAndRateLimit.ts, PkaLogDAllometryCard): Henderson-Hasselbalch pH 1–12 LogD curve plus Mouse, Rat, Beagle Dog → Human allometric PK table (CL, Vd, t½, F%, equivalent dose).',
        'Production API Rate Limiting, Security Headers & Audit Snapshot Ops (server.ts, AuthAndAuditView): bounded per-IP sliding-window limiters (12/min AI, 30/min external DB, 60/min log writes), iframe-safe security headers, customizable anomaly thresholds, and validated JSON snapshot export/restore.',
      ],
    },
    modules: ['Perf & Cmd+K', 'pKa / LogD7.4 & Allometry', 'FIH AI Grounding', 'Rate Limit & Audit Ops'],
    changes: [
      {
        kind: 'enhanced',
        module: 'Perf & Cmd+K',
        text: {
          zh: '为 5 个次级重型视图启用 React.lazy 分包加载，新增全局 Cmd/Ctrl+K 快捷命令面板与预测仪表盘 5 组领域子标签。',
          ja: '5 つの重量画面を React.lazy 分割し、グローバル Cmd/Ctrl+K パレットと予測 5 領域サブタブを追加。',
          en: 'Enabled React.lazy route splitting for 5 secondary views, added global Cmd/Ctrl+K Command Palette and 5 PredictionDashboard domain sub-tabs.',
        },
      },
      {
        kind: 'added',
        module: 'pKa / LogD7.4 & Allometry',
        text: {
          zh: '新增 pkaAllometryAndRateLimit.ts 与 PkaLogDAllometryCard，呈现 Henderson-Hasselbalch pH 1–12 LogD 曲线与鼠/犬→人体跨物种 PK 对照。',
          ja: 'pkaAllometryAndRateLimit.ts と PkaLogDAllometryCard を追加し、pH 1–12 LogD 曲線と種間アロメトリー PK を可視化。',
          en: 'Added pkaAllometryAndRateLimit.ts and PkaLogDAllometryCard for pH 1–12 LogD ionization profiling and Mouse/Rat/Dog→Human allometric PK.',
        },
      },
      {
        kind: 'enhanced',
        module: 'FIH AI Grounding',
        text: {
          zh: '将 FIH 人体日剂量、TI 与 LogD7.4 注入 Gemini 报告/对话接口，并在片段改构器与 ChEMBL 行打通一键加入候选队列闭环。',
          ja: 'FIH 用量・TI・LogD7.4 を Gemini API へ連携し、フラグメント改変と ChEMBL 行から候補キューへワンクリック追加を実現。',
          en: 'Injected FIH human dose, TI, and LogD7.4 into Gemini report/chat APIs and added 1-click Add-to-Candidates in Fragment Sketcher and ChEMBL rows.',
        },
      },
      {
        kind: 'validated',
        module: 'Rate Limit & Audit Ops',
        text: {
          zh: '上线服务端按 IP 滑动窗口限流与安全响应头，并在审计台支持自定义异常阈值与经严格 Schema 校验的 JSON 快照导出/恢复。',
          ja: 'IP 単位スライディングウィンドウ制限と安全ヘッダを有効化し、監査台に閾値調整と JSON スナップショット出力/復元を追加。',
          en: 'Enabled server per-IP sliding-window rate limiting and security headers, plus customizable audit thresholds and validated JSON snapshot export/restore.',
        },
      },
    ],
  },
  {
    version: 'v1.11.0',
    date: '2026-12-12',
    timestamp: '2026-12-12 20:20 PST',
    releaseType: 'Minor',
    category: 'science',
    tag: {
      zh: '历史版本 · FIH 人体剂量/治疗窗预测、2D 原子风险高亮与药化一键改构、ChEMBL 文献活性联动及访问审计趋势',
      ja: '過去バージョン · ヒト初回投与量(FIH)/治療域(TI)予測・2D 原子リスク強調＆フラグメント改変・ChEMBL 実測検索・監査トレンド',
      en: 'Archive · FIH Human Dose & TI Translation, 2D Atom Risk & Fragment Sketcher, Live ChEMBL Lookup & Audit Analytics',
    },
    summary: {
      zh: '围绕临床前转化预测、交互式药物化学改构、真实文献实验数据联动与安全审计可视化推出四大重磅升级：在性质预测新增基于 Well-Stirred 肝脏清除模型的人体首次给药剂量（FIH）与综合治疗指数（TI）转化模块（含降剂量灵敏度杠杆与批量对比），以及直连 EBI ChEMBL REST API 的实测 IC50/Ki 实时检索（支持一键同步湿实验校准与 2D 探索）和防公式注入的 26 列全量多维评估矩阵 CSV 导出；在分子探索器上线 PAINS / CYP 代谢软点 / hERG 药效团 2D 原子级彩色光环高亮与 8 种常用药化片段一键改构器（实时展示 ΔMW / ΔcLogP / ΔLogS 并支持撤销还原）；在访问审计台上线近 12 小时 UTC 访问趋势图、设备与时区分布、突发流量/脚本/多 IP 异常检测、日期区间筛选与管理员专属注册研究员目录。',
      ja: '臨床移行予測・対話型創薬化学改変・公開実測データ連携・監査分析の 4 大機能を強化：Well-Stirred 肝クリアランスモデルに基づくヒト初回投与量（FIH）と治療指数（TI）予測、EBI ChEMBL REST API 直結の IC50/Ki リアルタイム検索＆ウェット校正連携、数式インジェクション対策済み 26 列評価マトリクス CSV 出力を追加。分子探索には PAINS/CYP/hERG の 2D 原子レベル強調と 8 種フラグメント即時改変（ΔMW/ΔcLogP/ΔLogS 表示・Undo 対応）を搭載。訪問監査には直近 12 時間トレンド、端末・地域分布、異常検知アラート、日付フィルタ、管理者向け登録研究者ディレクトリを実装しました。',
      en: 'Delivered four major upgrades spanning translational PK/dose forecasting, interactive medicinal chemistry editing, live public bioactivity benchmarking, and security audit analytics: added FIH Human Dose & Therapeutic Index (TI) translation (Well-Stirred hepatic clearance, fu,p, oral F%, FDA MABEL starting dose, and 3 sensitivity levers), a hardened EBI ChEMBL REST API proxy for live IC50/Ki bioactivity lookup with 1-click DMTA wet-lab calibration & 2D inspection, and a formula-safe 26-column full matrix CSV export; upgraded Molecular Explorer with 2D atom-level PAINS/CYP/hERG risk halos and an 8-fragment 1-click MedChem sketcher with live ΔMW/ΔcLogP/ΔLogS readouts; and enhanced the Access Audit Console with 12-hour UTC trend bars, device/timezone breakdowns, burst/bot/multi-IP anomaly detection, date-range filtering, and an Admin-only Registered Researcher Directory.',
    },
    highlights: {
      zh: [
        'FIH 人体剂量与治疗窗（TI）转化引擎（HumanDoseCard）：联合 Well-Stirred 清除率 CL_h、血浆游离分数 fu,p、口服生物利用度 F%、t½ 与湿实验 Ki 校准推算预计人体 QD/BID 日剂量、FIH 起始剂量、治疗窗 TI 及 3 大降剂量灵敏度杠杆。',
        '分子探索器 2D 原子风险高亮与药化片段一键改构（Molecule2DViewer / MolecularExplorer）：支持 PAINS / CYP 代谢软点 / hERG 药效团图层开关，提供 +F、+CF₃、+OH、+OCH₃、+NH₂、+CN、+Pyr、+Morph 8 种一键改构与撤销/还原及 ΔMW/ΔcLogP/ΔLogS 实时对比。',
        'ChEMBL 实测活性代理与 26 列多维矩阵 CSV 导出（/api/external/chembl / ChemblBioactivityCard）：服务端白名单直连 EBI ChEMBL 检索真实文献 IC50/Ki，一键回灌 DMTA 湿实验校准或送入 2D 探索，并升级一键导出含 FIH/TI/hERG/CYP/P-gp/ESOL/Tox21 的 26 列完整矩阵 CSV。',
        '访问审计趋势与管理员运维增强（AuthAndAuditView / /api/access/logs）：新增近 12 小时 UTC 访问趋势图、设备与时区分布、5 分钟突发高频/CLI 脚本/单账号多 IP 异常告警、日期区间筛选及管理员专属 Cloud Firestore /users 目录。',
      ],
      ja: [
        'FIH ヒト投与量＆治療域（TI）予測（HumanDoseCard）：Well-Stirred CL_h・fu,p・経口 F%・半減期から QD/BID 予測用量・FIH 開始用量・TI・3 種の用量低減レバーを算出。',
        '2D 原子レベルリスク強調＆フラグメント改変（MolecularExplorer）：PAINS・CYP・hERG のレイヤー切替ハイライトと 8 種置換基のワンクリック改変（Undo/復元・Δ物性表示）。',
        'ChEMBL 実測活性プロキシ＆26 列評価マトリクス CSV（/api/external/chembl）：EBI ChEMBL から IC50/Ki をリアルタイム取得しウェット校正・2D 探索へ連携。',
        'アクセス監査トレンド＆管理者ディレクトリ（AuthAndAuditView）：12 時間 UTC トレンド・端末/地域分布・異常検知バナー・日付絞り込み・Firestore /users 登録研究者一覧を搭載。',
      ],
      en: [
        'FIH Human Dose & Therapeutic Index Engine (HumanDoseCard): computes Well-Stirred human CL_h, fu,p, oral F%, t½, predicted QD/BID daily dose, FDA MABEL starting dose, combined hERG/Tox21 TI, and 3 dose-reduction sensitivity levers.',
        '2D Atom-Level Risk Highlighting & Interactive Fragment Editor (MolecularExplorer): toggleable PAINS, CYP soft-spot, and hERG pharmacophore halos on 2D structures plus 8 1-click MedChem fragments (+F, +CF₃, +OH, +OCH₃, +NH₂, +CN, +Pyr, +Morph) with Undo, Reset, and live ΔMW/ΔcLogP/ΔLogS.',
        'Live ChEMBL Bioactivity Proxy & 26-Column Full Matrix CSV (/api/external/chembl, ChemblBioactivityCard): allowlisted EBI ChEMBL IC50/Ki lookup with 1-click DMTA wet-lab calibration and 2D structure inspection, plus formula-safe 26-column candidate matrix CSV export.',
        'Access Audit Analytics & Admin Researcher Directory (AuthAndAuditView): 12-hour UTC trend chart, device & timezone breakdowns, 5-min burst/bot/multi-IP anomaly alerts, date-range filters, and Admin-only Cloud Firestore /users directory.',
      ],
    },
    modules: ['FIH Human Dose & TI', '2D Risk & Sketcher', 'ChEMBL Bioactivity', 'Audit Analytics'],
    changes: [
      {
        kind: 'added',
        module: 'FIH Human Dose & TI',
        text: {
          zh: '新增 clinicalDoseAndSketcher.ts 与 HumanDoseCard，定量预测人体 QD/BID 日剂量、FIH 起始剂量、治疗窗 TI 与降剂量灵敏度杠杆。',
          ja: 'clinicalDoseAndSketcher.ts と HumanDoseCard を追加し、ヒト予測用量・FIH 開始用量・TI・感度レバーを算出。',
          en: 'Added clinicalDoseAndSketcher.ts and HumanDoseCard to forecast human QD/BID doses, FIH starting doses, TI margins, and sensitivity levers.',
        },
      },
      {
        kind: 'enhanced',
        module: '2D Risk & Sketcher',
        text: {
          zh: '升级 Molecule2DViewer 与 MolecularExplorer，新增原子级 PAINS/CYP/hERG 光环高亮与 8 种常用药化片段一键改构器。',
          ja: 'Molecule2DViewer・MolecularExplorer を拡張し、原子単位のリスク強調と 8 種フラグメント即時改変を搭載。',
          en: 'Upgraded Molecule2DViewer and MolecularExplorer with atom-level PAINS/CYP/hERG risk halos and an 8-fragment interactive sketcher.',
        },
      },
      {
        kind: 'added',
        module: 'ChEMBL Bioactivity',
        text: {
          zh: '新增白名单加固的 /api/external/chembl 代理接口、ChemblBioactivityCard 与防公式注入的 26 列全量多维评估矩阵 CSV 导出。',
          ja: 'ホワイトリスト保護された /api/external/chembl プロキシ、ChemblBioactivityCard、26 列フルマトリクス CSV 出力を追加。',
          en: 'Added allowlisted /api/external/chembl proxy, ChemblBioactivityCard with DMTA calibration sync, and formula-safe 26-column matrix CSV export.',
        },
      },
      {
        kind: 'enhanced',
        module: 'Audit Analytics',
        text: {
          zh: '升级 AuthAndAuditView 与 /api/access/logs，新增 12 小时趋势、设备/时区分布、异常告警、日期筛选与管理员注册用户目录。',
          ja: 'AuthAndAuditView と /api/access/logs を拡張し、12 時間トレンド・端末/時差分布・異常検知・日付フィルタ・管理者ユーザー一覧を実装。',
          en: 'Enhanced AuthAndAuditView and /api/access/logs with 12-hour UTC trends, device/timezone breakdowns, anomaly alerts, date filters, and Admin researcher directory.',
        },
      },
    ],
  },
  {
    version: 'v1.10.0',
    date: '2026-12-12',
    timestamp: '2026-12-12 18:55 PST',
    releaseType: 'Minor',
    category: 'platform',
    tag: {
      zh: '历史版本 · 独立登录页面、服务端访问者 IP/时间/设备实时审计与 Cloud Firestore RBAC 安全加固',
      ja: '過去バージョン · 専用ログインポータル・訪問者 IP/時刻/端末のリアルタイム監査＆Firestore RBAC 強化',
      en: 'Archive · Dedicated Login Portal, Server-Side Visitor IP/Timestamp Audit & Hardened Firestore RBAC',
    },
    summary: {
      zh: '正式上线独立账号登录中心与网站访问审计台：服务端自动记录访问者真实 IP、权威时间戳、浏览器/操作系统、事件类型（页面访问/登录/退出/模块切换）与会话追踪编号；支持 Google 实名一键登录与访客称呼标注，通过 RSA-SHA256 服务端验签严格执行三层隐私隔离（管理员全站审计 / 研究员个人云端审计 / 访客仅看自身会话），支持 CSV 防公式注入导出，并在 Cloud Firestore 部署加固后的 /users、/accessLogs 与 /admins 安全规则。',
      ja: '専用ログインポータルとサイト訪問 IP 監査ダッシュボードを公開：サーバー側で訪問者の実 IP・基準時刻・ブラウザ/OS・イベント種別（訪問/ログイン/ログアウト/タブ切替）を自動記録。Google ワンクリック認証とゲスト表示名に対応し、RSA-SHA256 トークン検証と 3 層プライバシー分離（管理者・個人・現セッション）、CSV 出力、および強化済み Firestore セキュリティルール（/users・/accessLogs・/admins）を完備しました。',
      en: 'Launched a dedicated Sign-In Portal and Visitor IP Access Audit Dashboard: Express backend authoritatively captures real client IP, server timestamps, parsed browser/OS/device, and event types (page_visit, login, logout, tab_switch); supports 1-click Google Sign-In and optional guest labels, cryptographic RS256 Firebase ID token verification with 3-tier privacy scoping (Admin Global / Personal Cloud / Current Session), formula-safe CSV export, and hardened Cloud Firestore security rules for /users, /accessLogs, and /admins.',
    },
    highlights: {
      zh: [
        '独立登录与账号中心（AuthAndAuditView）：展示服务端实时探测的访问者 IP、浏览器/操作系统、服务端时间与会话 ID，支持 Google 一键认证登录、访客显示称呼保存及已登录研究者云端档案（UID、累计登录次数、最近登录 IP）。',
        '网站访问记录与 IP 审计台：4 维 KPI 统计卡片、按用户/邮箱/IP/模块搜索与事件筛选、服务端实时日志与 Cloud Firestore 云端日志去重合并，以及防电子表格公式注入的一键 CSV 审计导出。',
        '服务端权威 IP 与 RS256 验签 API（/api/access/whoami、/api/access/log、/api/access/logs）：开启 trust proxy 解析真实来源 IP，实时校验 Firebase ID Token 签名并强制执行零跨用户 PII 泄露的隐私范围控制。',
        'Cloud Firestore 规则加固升级：新增 /users/{userId}、/accessLogs/{logId}、/admins/{adminUid} 蓝图与安全规则，强制 email_verified 管理员校验、禁止客户端越权提权、强制访问日志仅追加不可篡改并通过安全规则 ESLint 零告警验证。',
      ],
      ja: [
        '専用ログイン＆アカウントセンター（AuthAndAuditView）：サーバー検出 IP・ブラウザ/OS・基準時刻・セッション ID を表示し、Google 認証・ゲスト表示名設定・研究者クラウドプロフィール（UID・ログイン回数・最終 IP）を提供。',
        '訪問履歴＆IP 監査コンソール：4 指標 KPI、検索・イベント絞り込み、サーバー/Firestore ログ統合、スプレッドシート数式インジェクション対策済み CSV エクスポートを搭載。',
        'サーバー側 IP 追跡＆RS256 トークン検証 API（/api/access/*）：trust proxy で実 IP を抽出し、権限スコープ別に厳格なデータ分離を実施。',
        'Cloud Firestore セキュリティルール拡張：/users・/accessLogs・/admins の PII 隔離、権限昇格防止、追記専用ログを ESLint 検証済みでデプロイ。',
      ],
      en: [
        'Dedicated Login Portal & Researcher Profile (AuthAndAuditView): displays live server-detected client IP, browser/OS, server timestamp, and session ID alongside 1-click Google Sign-In, optional guest display labels, and synced researcher profiles (UID, login count, last login IP).',
        'Visitor & IP Access Audit Console: 4 KPI cards, search & event-type filtering, merged Live Server + Cloud Firestore log table, and spreadsheet-formula-safe CSV export.',
        'Server-Authoritative IP & RS256 Token Verification APIs (/api/access/whoami, /api/access/log, /api/access/logs): trust-proxy IP extraction, cryptographic Firebase JWT validation, and zero cross-user PII leakage.',
        'Hardened Firestore Rules Deployment: added /users/{userId}, /accessLogs/{logId}, and /admins/{adminUid} with verified-email admin RBAC, role anti-escalation, and append-only audit trails verified with 0 ESLint errors.',
      ],
    },
    modules: ['Login Portal', 'Visitor IP Audit', 'RS256 Token Guard', 'Firestore RBAC'],
    changes: [
      {
        kind: 'added',
        module: 'Login Portal',
        text: {
          zh: '新增 AuthAndAuditView 登录与账号中心及 TopBar 全局“登录 / 访问日志”入口，支持 Google 登录、访客称呼标注与云端账号档案展示。',
          ja: 'AuthAndAuditView ログインポータルと TopBar 導線を追加し、Google 認証・ゲスト識別・アカウントプロフィール表示に対応。',
          en: 'Added AuthAndAuditView sign-in portal and TopBar entry supporting Google Sign-In, guest labels, and cloud account profiles.',
        },
      },
      {
        kind: 'added',
        module: 'Visitor IP Audit',
        text: {
          zh: '新增服务端 /api/access/whoami、/api/access/log、/api/access/logs 接口及 accessLogUtils.ts 纯工具模块，自动记录访问者 IP、时间、设备与页面流转并支持 CSV 导出。',
          ja: 'サーバー側 /api/access/* API と accessLogUtils.ts を追加し、IP・時刻・端末・イベント記録と CSV 出力を実装。',
          en: 'Added /api/access/* endpoints and pure accessLogUtils.ts module for authoritative visitor IP, timestamp, device tracking, and CSV export.',
        },
      },
      {
        kind: 'validated',
        module: 'Firestore RBAC',
        text: {
          zh: '在 firebase-blueprint.json、security_spec.md 与 firestore.rules 中新增 /users、/accessLogs、/admins 强校验规则并通过 ESLint 与单元测试。',
          ja: '/users・/accessLogs・/admins の厳格な Firestore セキュリティルールとテストを追加・デプロイ。',
          en: 'Hardened and deployed Firestore rules for /users, /accessLogs, and /admins with verified admin RBAC, PII isolation, and unit test coverage.',
        },
      },
    ],
  },
  {
    version: 'v1.9.0',
    date: '2026-12-12',
    timestamp: '2026-12-12 18:25 PST',
    releaseType: 'Minor',
    category: 'science',
    tag: {
      zh: '历史版本 · hERG 心脏毒性/CYP DDI/P-gp、生物电子等排体跃迁、FEP/水分子置换与 TPP 立项矩阵',
      ja: '過去バージョン · hERG 心毒性/CYP DDI/P-gp・生物学的等価体ホッピング・FEP/水分子置換・TPP 合否マトリクス',
      en: 'Archive · hERG/CYP DDI/P-gp Safety, Bioisostere Hopping, FEP/WaterMap & TPP Go/No-Go Matrix',
    },
    summary: {
      zh: '全面补齐从早期苗头优化到临床前候选化合物（PCC）立项评审的核心定量壁垒：在性质预测新增 hERG 心脏安全药理（IC50、QTc 安全窗、4 亚型 CYP DDI 抑制与 P-gp 外排/Kp,uu）和可配置阈值的目标产品概况（TPP）红黄绿 6 维达标矩阵与一票否决归因；在分子探索器新增生物电子等排体与母核骨架跃迁引擎（量化专利新颖度、ΔLogS、ΔFsp³、ΔSA、ΔhERG 与 ΔΔG）；在 3D 对接工坊新增同系列 FEP 相对结合自由能微扰网络（含 3-Cycle 热力学闭环校验）与 WaterMap 风格高能水分子置换诊断；并将上述安全药理、TPP 与 FEP 指标完整注入 AI 科研报告推理上下文。',
      ja: 'ヒット最適化から前臨床候補（PCC）選定までの重要評価軸を大幅強化：hERG 心毒性（IC50・QTc 安全域）・4 種 CYP DDI 阻害・P-gp 排出/Kp,uu 予測と 6 項目 TPP 合否マトリクス（棄却帰属付き）を予測画面に追加。分子探索画面に生物学的等価体・母核ホッピングエンジン、3D ドッキング画面に FEP 摂動ネットワーク（熱力学サイクル閉合検証）＆ポケット水分子置換解析を搭載し、AI 研究レポートへ全指標を統合しました。',
      en: 'Completed the preclinical candidate (PCC) decision stack across safety pharmacology, IP-novelty scaffold hopping, relative free-energy perturbation, and TPP gating: added hERG IC50/QTc margin, 4-isoform CYP DDI inhibition & P-gp/Kp,uu efflux profiling plus a 6-gate configurable TPP Go/No-Go compliance matrix with veto attribution in Predictions; launched a Bioisostere & Core Scaffold Hopping engine in Molecular Explorer; added an interactive FEP ΔΔG Perturbation Network (with 3-cycle closure checks) and WaterMap pocket hydration diagnostics in 3D Docking; and grounded AI Research Reports with all new telemetry.',
    },
    highlights: {
      zh: [
        '临床前心脏安全药理（hERG）、CYP DDI 抑制与 P-gp 外排评估（SafetyPharmacologyCard）：定量预测 hERG IC50、基于 50 mg QD 游离 Cmax 的 QTc 安全窗、4 亚型 CYP450（3A4/2D6/2C9/1A2）抑制概率及 P-gp 外排比与预测入脑比 Kp,uu。',
        '生物电子等排体与母核骨架跃迁引擎（BioisostereHopCard）：自动对苯环、羧酸、酰胺、卤代芳环及胺/醚基团执行经典电子等排替换（吡啶、嘧啶、饱和环烷、1H-四唑、1,2,4-噁二唑、氟代吡啶、吗啉），量化专利新颖度（1-Tanimoto）与多维 Δ 收益并支持一键探索或加入候选。',
        'FEP 相对结合自由能微扰网络与口袋水分子置换分析（FepWaterMapCard）：构建闭环 ΔΔG 微扰图并实时校验 3-Cycle 热力学闭环误差，同时定位结合口袋内可置换高能水分子（Unhappy Waters）与保守水桥并给出修饰建议。',
        '目标产品概况（TPP）红黄绿立项矩阵与 AI 报告深度融合（TppComplianceCard）：支持 Oral FIC / CNS BIC / Fast-Follow 三套立项预设与 6 维门控（药效、口服 F%/P-gp、hERG/Tox21、溶解度、SA/PAINS、QED），直出一票否决归因并同步至 AI 科研报告横幅及 /api/agent/report 推理上下文。',
      ],
      ja: [
        '前臨床心毒性（hERG）・CYP DDI 阻害・P-gp 排出評価（SafetyPharmacologyCard）：hERG IC50、50 mg QD 遊離 Cmax 基準の QTc 安全域、4 種 CYP 阻害確率、P-gp 排出比および脳移行 Kp,uu を定量化。',
        '生物学的等価体＆母核骨格ホッピング（BioisostereHopCard）：ベンゼン環・カルボン酸・アミド等をピリジン・ピリミジン・シクロアルキル・テトラゾール・オキサジアゾール・モルホリンへ等価体置換し、特許新規性と多軸 Δ を即時比較。',
        'FEP 相対結合自由エネルギー摂動ネットワーク＆WaterMap 水分子置換（FepWaterMapCard）：閉回路 ΔΔG グラフと 3-Cycle 閉合誤差を検証し、置換可能な高エネルギー水と保存水橋を診断。',
        'TPP 合否マトリクス＆AI レポート統合（TppComplianceCard）：Oral FIC / CNS BIC / Fast-Follow の 3 プリセットと 6 ゲートで PCC 適格性と棄却要因を可視化し、AI レポート生成根拠へ自動同期。',
      ],
      en: [
        'Preclinical Cardiac Safety (hERG), CYP DDI & P-gp Efflux (SafetyPharmacologyCard): predicts hERG IC50, 50 mg QD free-Cmax QTc safety margin, 4-isoform CYP450 (3A4/2D6/2C9/1A2) DDI inhibition probabilities, P-gp efflux ratio, and brain Kp,uu.',
        'Bioisostere & Core Scaffold Hopping Engine (BioisostereHopCard): executes classic core replacements (pyridine, pyrimidine, sp³ cycloalkyl, 1H-tetrazole, 1,2,4-oxadiazole, fluoro-pyridine, morpholine), quantifying patent novelty (1−Tanimoto) and ΔLogS/ΔFsp³/ΔSA/ΔhERG/ΔΔG with 1-click Inspect & Add.',
        'FEP ΔΔG Perturbation Network & Pocket WaterMap (FepWaterMapCard): builds a closed-cycle SVG perturbation graph with 3-cycle closure verification and flags displaceable unhappy pocket waters vs conserved H-bond bridges.',
        'Target Product Profile (TPP) Go/No-Go Matrix & AI Report Sync (TppComplianceCard): configurable Oral FIC / CNS BIC / Fast-Follow presets across 6 traffic-light gates with explicit veto attribution synced to the AI Report banner and /api/agent/report context.',
      ],
    },
    modules: ['hERG / DDI / P-gp', 'Bioisostere Hops', 'FEP & WaterMap', 'TPP Compliance'],
    changes: [
      {
        kind: 'added',
        module: 'hERG / DDI / P-gp',
        text: {
          zh: '新增 preclinicalEngine.ts 安全药理模型（computeSafetyPharmacology）与 SafetyPharmacologyCard，预测 hERG IC50、QTc 安全窗、4 亚型 CYP DDI 抑制与 P-gp 外排/Kp,uu。',
          ja: 'preclinicalEngine.ts に hERG・CYP DDI・P-gp 安全性薬理モデルと SafetyPharmacologyCard を追加。',
          en: 'Added computeSafetyPharmacology and SafetyPharmacologyCard predicting hERG IC50, QTc margin, 4-isoform CYP DDI, and P-gp/Kp,uu.',
        },
      },
      {
        kind: 'added',
        module: 'Bioisostere Hops',
        text: {
          zh: '新增生物电子等排体与母核骨架跃迁引擎（computeBioisostereHops）与 BioisostereHopCard，支持一键探索跃迁骨架或加入候选队列。',
          ja: '生物学的等価体・骨格ホッピングエンジンと BioisostereHopCard を分子探索器へ追加。',
          en: 'Added computeBioisostereHops and BioisostereHopCard in Molecular Explorer with 1-click Inspect Hop and Add Candidate actions.',
        },
      },
      {
        kind: 'added',
        module: 'FEP & WaterMap',
        text: {
          zh: '在 3D 对接工坊新增 FEP 相对结合自由能微扰网络与口袋水分子热力学诊断卡片（FepWaterMapCard），含交互式 SVG 微扰图与 3-Cycle 闭环误差校验。',
          ja: '3D ドッキング画面に FEP 摂動ネットワーク（SVG グラフ・3-Cycle 閉合検証）＆WaterMap 水分子診断（FepWaterMapCard）を追加。',
          en: 'Added interactive FEP ΔΔG Perturbation Network, 3-cycle closure table, and WaterMap pocket hydration diagnostics in 3D Docking.',
        },
      },
      {
        kind: 'enhanced',
        module: 'TPP Compliance',
        text: {
          zh: '新增 6 维目标产品概况（TPP）达标矩阵（TppComplianceCard），并将 hERG/DDI/P-gp、TPP 达标统计与 FEP/水分子摘要注入研究报告横幅与 /api/agent/report 推理上下文。',
          ja: '6 項目 TPP 合否マトリクス（TppComplianceCard）を追加し、安全薬理・TPP・FEP 指標を研究レポートと /api/agent/report 根拠へ統合。',
          en: 'Added 6-gate TPP Compliance Matrix (TppComplianceCard) and grounded ResearchReportView & /api/agent/report with safety, TPP, and FEP/WaterMap telemetry.',
        },
      },
    ],
  },
  {
    version: 'v1.8.0',
    date: '2026-12-12',
    timestamp: '2026-12-12 17:35 PST',
    releaseType: 'Minor',
    category: 'science',
    tag: {
      zh: 'DMTA 全局联动、适应症 MPO 权重、MMP 活性悬崖、CYP 软点与 2D 相互作用图',
      ja: 'DMTA 全モジュール同期・疾患別 MPO・MMP 活性クリフ・CYP 代謝軟点・2D 相互作用図',
      en: 'Global DMTA Sync, Indication MPO, MMP Activity Cliffs, CYP Soft-Spots & 2D Pose Diagram',
    },
    summary: {
      zh: '进一步深化药物化学决策闭环与全平台数据联动：将 DMTA 湿实验实测反馈提升至全局状态并同步至口服 PK/PD 模拟器、AI 科研报告、JSON 项目包及 Cloud Firestore 新增 assayFeedback 子集合；新增适应症驱动的 MPO 多参数实时权重调优器；新增匹配分子对（MMP）与活性悬崖（SALI）构效分析；并在 3D 对接工坊与分子探索器分别落地 PoseView 风格 2D 蛋白-配体相互作用图（支持 .svg 导出）及 CYP3A4/2D6 代谢软点阻断设计。',
      ja: '創薬化学の意思決定ループと全画面連携をさらに強化：ウェットラボ実測データをグローバル状態へ昇格し、経口 PK/PD・AI レポート・JSON バンドル・Cloud Firestore 新規 assayFeedback サブコレクションへ自動同期。疾患別 MPO 重み最適化、MMP 活性クリフ（SALI）解析、PoseView 風 2D 相互作用図（.svg 出力）、CYP3A4/2D6 代謝軟点ブロック類似体提案を搭載。',
      en: 'Deepened medicinal chemistry decision intelligence and cross-module state sync: lifted DMTA wet-lab assay feedback into global state synced across Oral PK/PD, AI Research Reports, JSON bundles, and a new Cloud Firestore assayFeedback subcollection; added Indication-Driven MPO real-time scoring & weight optimization; launched Matched Molecular Pair (MMP) & SALI Activity Cliff analysis; and added a PoseView-style 2D Protein-Ligand Interaction Diagram (.svg export) plus CYP3A4/2D6 Metabolic Soft-Spot Blocker.',
    },
    highlights: {
      zh: [
        'DMTA 湿实验全局跨模块联动与云端持久化：录入实测 IC50/Ki 与 LogS 后，口服 PK/PD 模拟器自动切换至实测校准模式（显示「湿实验实测校准」徽章），AI 科研报告自动注入实测 RMSE 与校准残差，JSON 项目包完整导入导出，并同步写入 Cloud Firestore /researchRuns/{runId}/assayFeedback 子集合。',
        '适应症驱动 MPO 多参数评分与实时权重调优（MpoOptimizerCard）：内置「外周口服小分子 / 中枢神经 CNS / 共价激酶 / 安全性优先」4 套药化预设及溶解度、安全性、类药性、结合亲和力 4 路滑块，拖动即实时重排全平台候选排序。',
        '匹配分子对（MMP）与活性悬崖（SALI）构效分析（MmpActivityCliffCard）：自动配对高相似分子计算 Morgan Tanimoto 与 SALI 指数，识别「活性悬崖 / 平滑 SAR / 骨架跃迁」并提示结构变更（ΔScore / ΔΔG / ΔLogS）。',
        'PoseView 风格 2D 相互作用图与 CYP3A4/2D6 代谢软点阻断：在 3D 对接工坊自动生成高清 2D 蛋白-配体氢键/疏水/π-π/盐桥接触图并支持一键 .svg 下载；在分子探索器自动定位 CYP 氧化软点并生成经校验的氟代/氘代阻断类似物，一键跳转探索。',
      ],
      ja: [
        'DMTA ウェットラボ全画面連携＆クラウド永続化：実測 IC50/Ki・LogS を入力すると、経口 PK/PD が実測較正モードへ即時切替され、AI レポート・JSON バンドル・Cloud Firestore assayFeedback サブコレクションへ自動同期。',
        '疾患別 MPO 多パラメータ最適化（MpoOptimizerCard）：末梢経口・CNS 脳移行・共有結合キナーゼ・安全性重視の 4 プリセットと 4 軸スライダーで全画面の候補順位をリアルタイム再計算。',
        'MMP マッチド分子ペア＆活性クリフ（SALI）解析（MmpActivityCliffCard）：高類似ペアの Tanimoto と SALI 指数を算出し、活性クリフ・平滑 SAR・骨格ホップを自動分類。',
        '2D タンパク質-リガンド相互作用図＆CYP3A4/2D6 代謝軟点ブロッカー：3D ドッキング画面で PoseView 風 2D 図と .svg 保存を追加し、分子探索画面で CYP 代謝軟点とブロック類似体を即時提案。',
      ],
      en: [
        'Global DMTA Wet-Lab Cross-Module Sync & Cloud Persistence: experimental IC50/Ki and LogS measurements automatically switch Oral PK/PD into Wet-Lab Calibrated mode, ground AI Research Reports, round-trip in JSON bundles, and persist to Cloud Firestore /researchRuns/{runId}/assayFeedback.',
        'Indication-Driven MPO Scoring & Real-Time Weight Optimizer (MpoOptimizerCard): 4 medicinal chemistry presets (Peripheral Oral, CNS Penetrant, Covalent Kinase, Safety-First) plus 4 live weight sliders dynamically re-rank candidates across all views.',
        'Matched Molecular Pairs (MMP) & Activity Cliff (SALI) Analyzer (MmpActivityCliffCard): pairs close analogs via Morgan Tanimoto to compute SALI indices, classifying Activity Cliffs, Smooth SAR, and Scaffold Hops with ΔScore / ΔΔG / ΔLogS.',
        'PoseView-Style 2D Interaction Diagram & CYP3A4/2D6 Metabolic Soft-Spot Blocker: 1-click .svg 2D contact schematic in 3D Docking Studio plus CYP3A4/2D6 soft-spot detection with validated blocked analog SMILES and 1-click inspection in Molecular Explorer.',
      ],
    },
    modules: ['DMTA Global Sync', 'Indication MPO', 'MMP & SALI Cliffs', '2D Pose & CYP Soft-Spots'],
    changes: [
      {
        kind: 'enhanced',
        module: 'DMTA Global Sync',
        text: {
          zh: '将湿实验测量记录提升至全局状态并同步至口服 PK/PD 模拟器（实测校准模式）、AI 科研报告（顶部同步状态条与 /api/agent/report 提示词注入）、JSON 项目包及 Cloud Firestore assayFeedback 子集合。',
          ja: 'ウェットラボ実測データをグローバル状態化し、経口 PK/PD・AI レポート・JSON バンドル・Cloud Firestore assayFeedback サブコレクションへ連携。',
          en: 'Lifted wet-lab measurements to global state synced across Oral PK/PD calibration, AI Report grounding, JSON bundles, and Cloud Firestore assayFeedback.',
        },
      },
      {
        kind: 'added',
        module: 'Indication MPO',
        text: {
          zh: '新增 medicinalChemistry.ts MPO 权重引擎（applyMpoScoring）与 MpoOptimizerCard，支持 4 套适应症预设与 4 路实时滑块重排。',
          ja: 'medicinalChemistry.ts に MPO スコア再計算エンジンと MpoOptimizerCard（4 プリセット＋4 スライダー）を追加。',
          en: 'Added indication-driven MPO engine (applyMpoScoring) and MpoOptimizerCard with 4 presets and 4 live weight sliders.',
        },
      },
      {
        kind: 'added',
        module: 'MMP & SALI Cliffs',
        text: {
          zh: '新增匹配分子对与活性悬崖引擎（computeMmpActivityCliffs）与 MmpActivityCliffCard，量化 SALI 指数并标记活性悬崖与骨架跃迁。',
          ja: 'マッチド分子ペア＆活性クリフ（SALI）解析エンジンと MmpActivityCliffCard を予測ダッシュボードに搭載。',
          en: 'Added Matched Molecular Pair & SALI Activity Cliff analyzer (computeMmpActivityCliffs, MmpActivityCliffCard) in Predictions.',
        },
      },
      {
        kind: 'added',
        module: '2D Pose & CYP Soft-Spots',
        text: {
          zh: '在 3D 对接工坊新增 PoseView 风格 2D 相互作用图卡片（InteractionDiagram2DCard，支持 .svg 下载）；在分子探索器新增 CYP3A4/2D6 代谢软点阻断卡片（CypSoftSpotCard，支持阻断类似物一键探索）。',
          ja: '3D ドッキングに 2D 相互作用図（.svg 出力対応）を、分子探索に CYP3A4/2D6 代謝軟点ブロッカー（類似体探索連携）を追加。',
          en: 'Added PoseView-style 2D Interaction Diagram (.svg export) in 3D Docking and CYP3A4/2D6 Metabolic Soft-Spot Blocker in Molecular Explorer.',
        },
      },
    ],
  },
  {
    version: 'v1.7.0',
    date: '2026-12-12',
    timestamp: '2026-12-12 17:20 PST',
    releaseType: 'Minor',
    category: 'science',
    tag: {
      zh: 'DMTA 闭环 · 合成可及性/PAINS、湿实验校准、口服 PK/PD 与 PDB/SDF 导出',
      ja: 'DMTA ループ · 合成難易度/PAINS・ウェットラボ較正・経口 PK/PD・PDB/SDF 出力',
      en: 'DMTA Loop · SA/PAINS Retrosynthesis, Wet-Lab Calibration, Oral PK/PD & PDB/SDF Export',
    },
    summary: {
      zh: '全面打通药物发现 DMTA（设计-合成-测试-分析）科研闭环：新增合成可及性评分（SA Score 1–10）、Fsp³ 立体复杂度、PAINS/Brenk 过滤与逆合成断键路线；新增湿实验实测 IC50/Ki 与 LogS 录入及在线贝叶斯核校准；新增临床前口服 PK/PD 24h 游离血药浓度与靶点占有率模拟器；并打通标准 .pdb / .sdf 工业级结构文件导出与 Firestore 深度推理字段云端持久化升级。',
      ja: '創薬 DMTA（設計・合成・試験・解析）クローズドループを完成：合成難易度（SA Score 1–10）・Fsp³・PAINS/Brenk フィルタ・逆合成切断経路、実測 IC50/Ki・LogS 入力によるオンラインベイズ較正、前臨床経口 PK/PD 24時間遊離血中濃度＆標的占有率シミュレータ、さらに標準 .pdb / .sdf 構造エクスポートと Firestore 推論トレース永続化を実装。',
      en: 'Completed the full DMTA (Design-Make-Test-Analyze) closed loop: Synthetic Accessibility (SA Score 1–10), Fsp³, PAINS/Brenk filtering & retrosynthesis disconnection planning; Wet-Lab Assay Feedback & Online Bayesian Kernel Calibration; Preclinical Oral PK/PD 24h Plasma Exposure & Target Occupancy Simulator; plus industry-standard .pdb / .sdf structural export and upgraded Cloud Firestore rules persisting v1.5/v1.6 reasoning traces and Red-Team critiques.',
    },
    highlights: {
      zh: [
        '合成可及性（SA Score 1–10）、Fsp³、PAINS/Brenk 过滤器与逆合成路线（SynthesisPainsCard）：评估重原子、环系、手性中心复杂度，自动拦截迈克尔受体/邻苯二酚/硝基芳烃等 PAINS/Brenk 警示基团，规划商业前体逆合成断键步骤并支持单分子 .sdf 下载。',
        'DMTA 湿实验反馈闭环与在线贝叶斯校准（WetLabCalibrationCard）：支持录入实测 IC50/Ki (nM)、LogS 及毒性实测值，实时计算亲和力与水溶性 RMSE，通过 Morgan Tanimoto 相似性核跨分子传递残差、收窄 90% 共形不确定度区间并自动重排第 2 轮候选优先级。',
        '临床前口服 PK/PD 血药曲线与 24h 靶点占有率模拟（PkPdSimulatorCard）：交互式切换 25/50/100/200 mg 与 QD/BID 给药方案，SVG 双轴实时绘制游离血药浓度 C_free(t) 与靶点占有率 TO%(t)，量化口服生物利用度 F%、t½、>IC90 持续时长与安全窗口结论。',
        '工业级 .pdb / .sdf 结构导出与 Cloud Firestore 规则升级：在 3D 对接工坊一键导出兼容 PyMOL/ChimeraX 的蛋白口袋+配体 .pdb 复合物及全批次 .sdf V2000 分子库；升级 firestore.rules 与 historyService，原生云端持久化 reasoningMode、reasoningTrace 与 redTeamCritique。',
      ],
      ja: [
        '合成難易度（SA Score 1–10）・Fsp³・PAINS/Brenk フィルタ＆逆合成経路（SynthesisPainsCard）：重原子・環系・不斉中心から合成難度を評価し、マイケル受容体等の警告構造を自動検出し、逆合成ステップ提示と .sdf 出力に対応。',
        'DMTA ウェットラボ較正ループ（WetLabCalibrationCard）：実測 IC50/Ki・LogS・毒性値を入力すると、親和性・LogS RMSE を即時算出し、Morgan 類似度カーネルで未測定候補の事後スコアと 90% 共形区間をオンライン更新して第2波候補を再順位付け。',
        '前臨床経口 PK/PD 血中濃度＆24h 標的占有率シミュレータ（PkPdSimulatorCard）：25/50/100/200 mg × QD/BID を即時切替し、C_free(t) と TO%(t) の二軸 SVG 曲線、F%、t½、>IC90 時間、安全マージン判定を表示。',
        '標準 .pdb / .sdf 構造エクスポート＆Cloud Firestore ルール更新：PyMOL/ChimeraX 互換 .pdb 複合体と一括 .sdf V2000 出力を実装し、reasoningMode / reasoningTrace / redTeamCritique の検証済みクラウド保存に対応。',
      ],
      en: [
        'Synthetic Accessibility (SA Score 1–10), Fsp³, PAINS/Brenk Filter & Retrosynthesis (SynthesisPainsCard): quantifies heavy-atom/ring/chiral complexity, flags PAINS/Brenk liabilities (e.g., Michael acceptors, catechols, nitroaromatics), proposes commercial disconnection routes, and exports single-molecule .sdf files.',
        'DMTA Wet-Lab Assay Feedback & Online Bayesian Calibration (WetLabCalibrationCard): ingests experimental IC50/Ki (nM), LogS, and Tox%, computes live affinity/LogS RMSE, propagates residuals across unmeasured peers via Morgan Tanimoto kernels to shrink 90% conformal uncertainty, and reprioritizes Wave 2 candidates.',
        'Preclinical Oral PK/PD Plasma Curve & 24h Target Occupancy Simulator (PkPdSimulatorCard): interactive 25/50/100/200 mg × QD/BID regimen selector with dual-axis 24h SVG free concentration C_free(t) & TO%(t) plot, F%, t½, Hours > IC90, and safety margin verdict.',
        'Standard .pdb / .sdf Export & Cloud Firestore Persistence Upgrade: 1-click PyMOL/ChimeraX-ready docked complex .pdb and batch .sdf V2000 library downloads in 3D Docking Studio; upgraded firestore.rules & historyService to persist bounded reasoningMode, reasoningTrace, and redTeamCritique.',
      ],
    },
    modules: ['SA & PAINS Retrosynthesis', 'DMTA Wet-Lab Calibration', 'Oral PK/PD Simulator', 'PDB/SDF & Firestore Rules'],
    changes: [
      {
        kind: 'added',
        module: 'SA & PAINS Retrosynthesis',
        text: {
          zh: '新增 dmtaEngine.ts 合成可及性/PAINS/逆合成引擎与 SynthesisPainsCard，集成至分子探索器并支持单分子 .sdf V2000 导出。',
          ja: 'dmtaEngine.ts 合成難易度・PAINS・逆合成エンジンと SynthesisPainsCard を分子探索画面に統合し、単一分子 .sdf 出力を追加。',
          en: 'Added computeSynthesisAndPains engine and SynthesisPainsCard in Molecular Explorer with single-molecule .sdf V2000 export.',
        },
      },
      {
        kind: 'added',
        module: 'DMTA Wet-Lab Calibration',
        text: {
          zh: '在性质预测仪表盘新增湿实验实测回传与在线贝叶斯核校准引擎（computeWetLabCalibration）及 WetLabCalibrationCard，支持一键载入示例数据并动态收窄 90% 置信区间。',
          ja: '物性予測ダッシュボードに実測データ入力＆ベイズ核較正エンジン（computeWetLabCalibration）と WetLabCalibrationCard を追加。',
          en: 'Added wet-lab assay feedback & Morgan kernel Bayesian calibration (computeWetLabCalibration, WetLabCalibrationCard) in Predictions with 1-click demo assays.',
        },
      },
      {
        kind: 'added',
        module: 'Oral PK/PD Simulator',
        text: {
          zh: '新增 1-室口服 PK/PD 动力学生物利用度与 24h 靶点占有率仿真引擎（simulateOralPkPd）及交互式双轴 SVG 曲线卡片 PkPdSimulatorCard。',
          ja: '1-コンパートメント経口 PK/PD 動態＆24時間標的占有率シミュレータ（simulateOralPkPd）と二軸 SVG カード PkPdSimulatorCard を追加。',
          en: 'Added 1-compartment oral PK/PD & 24h Target Occupancy simulator (simulateOralPkPd) with interactive dose/regimen dual-axis SVG card PkPdSimulatorCard.',
        },
      },
      {
        kind: 'enhanced',
        module: 'PDB/SDF & Firestore Rules',
        text: {
          zh: '新增 chemExport.ts 在 3D 对接工坊实现 .pdb 复合物与全批次 .sdf 库一键导出；同步升级 firebase-blueprint.json、firestore.rules（通过 ESLint 与单测）并部署上线，云端完整持久化深度推理链与红队审校字段。',
          ja: 'chemExport.ts により 3D ドッキング画面で .pdb/.sdf 一括出力を追加し、firestore.rules・historyService を更新・検証・デプロイして推論トレースと紅隊監査のクラウド永続化を完了。',
          en: 'Added .pdb complex and batch .sdf V2000 exports in 3D Docking Studio via chemExport.ts; upgraded, linted, tested, and deployed firestore.rules + historyService to persist reasoningMode, reasoningTrace, and redTeamCritique.',
        },
      },
    ],
  },
  {
    version: 'v1.6.0',
    date: '2026-12-11',
    timestamp: '2026-12-11 21:38 PST',
    releaseType: 'Minor',
    category: 'science',
    tag: {
      zh: '前沿推理 · 对抗式审校、贝叶斯主动学习、突变耐药与束搜索优化',
      ja: '高度推論 · 敵対的監査・能動学習・変異耐性・ビーム探索最適化',
      en: 'Advanced Inference · Red-Team Critic, Active Learning, Mutational Resistance & Beam Search',
    },
    summary: {
      zh: '构建四项前沿科学推理引擎：在 AI 科研报告新增对抗式科学审校（Red-Team Critic）与 Go/No-Go 正反证据矩阵；在性质预测新增贝叶斯主动学习（EI / UCB）与首轮最小湿实验推荐组合；在 3D 对接新增靶点口袋突变耐药推理（ΔΔG_mut 与 Ki 倍率）；在分子探索器升级多步组合式束搜索（Parent → Gen 1 → Gen 2）先导优化轨迹。',
      ja: '4つの高度推論エンジンを統合：AI レポートに敵対的レビュー（Red-Team Critic）と Go/No-Go 賛否行列、物性予測にベイズ能動学習（EI / UCB）と最小第1波実験パネル、3D ドッキングに標的ポケット変異耐性推論（ΔΔG_mut・Ki 倍率）、分子探索に 2 段階ビーム探索リード最適化（Parent → Gen 1 → Gen 2）を追加。',
      en: 'Launched four advanced scientific inference engines: Adversarial Red-Team Critic & Go/No-Go Pro/Con Evidence Matrix in Research Report, Bayesian Active Learning (EI/UCB) & Minimal Next-Wave Assay Panel in Predictions, Target Pocket Mutational Resistance (ΔΔG_mut & Ki fold shift) in 3D Docking, and Multi-Step Beam-Search Lead Optimization (Parent → Gen 1 → Gen 2) in Molecular Explorer.',
    },
    highlights: {
      zh: [
        '对抗式科学审校（Red-Team Critic）与正反证据矩阵：自动交叉检测跨模型矛盾（如高 ipTM 与化学域外冲突、强亲和力与 Tox21/共价警示冲突），输出 GO / CONDITIONAL GO / NO-GO 决策门控、必做湿实验证伪清单及 Gemini 审校 Agent 反方质询。',
        '贝叶斯主动学习与湿实验信息增益推理（EI / UCB）：融合预测均值、90% 共形不确定度 σ 与 Morgan 骨架新颖度，精确区分「直接推进型（Exploit）」与「高信息增益探索型（Explore）」，推荐首轮最小湿实验组合并估算模型不确定度收窄幅度。',
        '靶点口袋突变耐药推理（ΔΔG_mut · Ki 倍率 · ΔipTM）：覆盖 GCK、EGFR（T790M/C797S/L858R）、BRAF、KRAS、Mpro、PPARG、GLP1R 及实时 UniProt 靶点的临床/遗传热点突变，量化候选分子抗耐药鲁棒分。',
        '多步组合式先导优化束搜索（Parent → Gen 1 → Gen 2）：通过 Beam Search 自动串联两步互补 R-基团修饰，剪枝 Lipinski 退化分支，实时输出 Δ评分 / ΔLogS / ΔTox21 / Δ对接 ΔG / ΔipTM 帕累托演进轨迹。',
      ],
      ja: [
        '敵対的科学レビュー（Red-Team Critic）＆賛否エビデンス行列：モデル間矛盾（高 ipTM × 適用領域外、強親和力 × 毒性・共有結合警告など）を検出し、GO / CONDITIONAL GO / NO-GO ゲートと Gemini 反証サマリーを出力。',
        'ベイズ能動学習・情報利得推論（EI / UCB）：予測平均・共形不確実性 σ・骨格新規性から Exploit 候補と Explore 候補を選別し、第1波最小実験パネルと不確実性低減率を提案。',
        '標的ポケット変異耐性推論（ΔΔG_mut・Ki 倍率・ΔipTM）：GCK・EGFR（T790M/C797S 等）・BRAF・KRAS・Mpro・PPARG・GLP1R の主要変異に対する耐性シフトとロバスト度を算出。',
        '多段階ビーム探索リード最適化（Parent → Gen 1 → Gen 2）：相補的な 2 段階修飾を自動探索し、Lipinski 悪化枝を除外した最適パレート軌跡をワンクリック検証可能に。',
      ],
      en: [
        'Adversarial Red-Team Critic & Pro/Con Evidence Matrix: detects cross-model contradictions (e.g., high ipTM vs. OOD scaffold, strong affinity vs. Tox21/covalent alerts), issues GO/CONDITIONAL_GO/NO_GO gates, wet-lab falsification checklists, and Gemini Critic synthesis.',
        'Bayesian Active Learning & Expected Information Gain (EI/UCB): combines score, 90% conformal uncertainty σ, and Morgan scaffold novelty to separate Exploit leads from high-value Explore candidates and propose a Minimal Next-Wave Assay Panel.',
        'Target Pocket Mutational Resistance Inference (ΔΔG_mut · Ki Fold · ΔipTM): models clinical/hereditary hotspot mutations across GCK, EGFR (T790M/C797S/L858R), BRAF, KRAS, Mpro, PPARG, GLP1R, and live UniProt targets to score candidate robustness.',
        'Multi-Step Beam-Search Lead Optimization (Parent → Gen 1 → Gen 2): chains complementary two-step medicinal chemistry edits, prunes Lipinski regressions, and ranks Pareto trajectories by ΔScore, ΔLogS, ΔTox21, ΔDocking ΔG, and ΔipTM.',
      ],
    },
    modules: ['Red-Team Critic', 'Bayesian Active Learning', 'Mutational Resistance', 'Beam-Search Optimizer'],
    changes: [
      {
        kind: 'added',
        module: 'Red-Team Critic',
        text: {
          zh: '新增对抗式审校推理引擎（computeRedTeamAudit）与 RedTeamAuditCard，并升级 /api/agent/report 注入红队矛盾审计与 redTeamCritique 结构化反方输出。',
          ja: '敵対的レビュー推論エンジン（computeRedTeamAudit）と RedTeamAuditCard を追加し、/api/agent/report に redTeamCritique スキーマを統合。',
          en: 'Added deterministic Red-Team Critic engine (computeRedTeamAudit), RedTeamAuditCard UI, and structured redTeamCritique synthesis in /api/agent/report.',
        },
      },
      {
        kind: 'added',
        module: 'Bayesian Active Learning',
        text: {
          zh: '在性质预测仪表盘新增贝叶斯主动学习引擎（高斯预期增益 EI、UCB 采集分、Morgan 新颖度）与 ActiveLearningCard，自动规划首轮最小湿实验验证面板。',
          ja: '物性予測ダッシュボードにベイズ能動学習エンジン（ガウス EI・UCB・骨格新規性）と ActiveLearningCard を追加。',
          en: 'Added Gaussian Expected Improvement (EI), UCB acquisition scoring, scaffold novelty, and Next-Wave Assay Panel recommendation in ActiveLearningCard.',
        },
      },
      {
        kind: 'added',
        module: 'Mutational Resistance',
        text: {
          zh: '在 3D 分子对接工作室新增靶点口袋突变耐药推理引擎与 MutationalResistanceCard，按位阻、氢键与共价锚点计算 ΔΔG_mut、298K Ki 倍率与 ΔipTM。',
          ja: '3D ドッキングスタジオに標的ポケット変異耐性推論と MutationalResistanceCard を統合し、ΔΔG_mut・Ki 倍率・ΔipTM を算出。',
          en: 'Added Target Pocket Mutational Resistance engine & MutationalResistanceCard in 3D Docking Studio computing ΔΔG_mut, 298K Ki fold shift, and ΔipTM.',
        },
      },
      {
        kind: 'added',
        module: 'Beam-Search Optimizer',
        text: {
          zh: '在分子探索器新增多步束搜索先导优化引擎（runBeamSearchOptimization）与 BeamSearchOptimizerCard，展示 Parent → Gen 1 → Gen 2 演进轨迹并支持一键检视或加入工作台。',
          ja: '分子探索器に 2 段階ビーム探索リード最適化（runBeamSearchOptimization）と BeamSearchOptimizerCard を追加。',
          en: 'Added two-step Beam-Search Lead Optimization (runBeamSearchOptimization) & BeamSearchOptimizerCard in Molecular Explorer with one-click inspect and workspace add.',
        },
      },
      {
        kind: 'validated',
        module: 'Advanced Inference Tests',
        text: {
          zh: '新增 5 组纯推理单元测试（覆盖 EGFR C797S 共价耐药、高斯 EI/UCB 排序、红队矛盾检测、两步束搜索及三语键对齐），全套 35 项测试与无头浏览器实测零报错通过。',
          ja: 'EGFR C797S 共有結合耐性・EI/UCB 順位・Red-Team 矛盾検出・2 段階ビーム探索・3 言語整合性を検証する単体テストとブラウザ検証を完了。',
          en: 'Added 5 unit tests covering EGFR C797S covalent resistance, Gaussian EI/UCB ranking, Red-Team contradiction detection, 2-step beam search, and trilingual key parity, passing 35/35 tests + live browser checks.',
        },
      },
    ],
  },
  {
    version: 'v1.5.0',
    date: '2026-12-11',
    timestamp: '2026-12-11 21:15 PST',
    releaseType: 'Minor',
    category: 'science',
    tag: {
      zh: 'AF3 复合物推理、共形校准与深度思维链',
      ja: 'AF3 複合体推論・共形信頼区間・深層思考モード',
      en: 'AF3 Complex Inference, Conformal XAI & Deep Thinking',
    },
    summary: {
      zh: '全面升级科学推理与 AI 推理引擎：在 3D 对接引入 AlphaFold 3 风格蛋白-配体界面 ipTM / Ranking Confidence 与 298 K Boltzmann 构象系综概率；在性质预测新增多模型校准置信度、90% 共形不确定度区间、SHAP 评分归因与反事实敏感性推理；在科研报告引入 Gemini 深度思维模式（ThinkingLevel）与四阶段可审计证据推理链。',
      ja: '科学的推論と AI 推論エンジンを全面刷新。3D ドッキングに AlphaFold 3 準拠の界面 ipTM・Ranking Confidence・298 K Boltzmann 占有率を導入し、物性予測にマルチモデル較正信頼度・90% 共形予測区間・SHAP 要因寄与分解・反事実感度推論を追加。さらに Gemini 深層思考モード（ThinkingLevel）と4段階の監査可能な推論トレースを搭載。',
      en: 'Major scientific & AI inference upgrade: introduced AlphaFold 3-style protein-ligand interface ipTM, Ranking Confidence, and 298 K Boltzmann pose ensemble probabilities in 3D Docking; multi-model calibrated confidence, 90% conformal uncertainty intervals, SHAP-like score attribution, and counterfactual sensitivity inference in Predictions; and Gemini Deep Thinking mode (ThinkingLevel) with an auditable 4-stage Chain-of-Evidence trace.',
    },
    highlights: {
      zh: [
        'AlphaFold 3 风格复合物界面推理：联合蛋白口袋 pLDDT、界面 PAE、口袋填充率与构象应变能，精确计算 ipTM、pTM、AF3 排序置信度（0.8×ipTM + 0.2×pTM − 冲突罚项）、应变校正 ΔG 与 298 K Boltzmann 构象系综概率。',
        '多模型校准置信度与 90% 共形不确定度区间：融合结构置信、化学适用域（AD）、热力学构象主导度与毒性模型共识四大维度，输出 0–100% 校准置信度、ΔG / LogS 共形预测区间及主动推理护栏预警。',
        '可解释 AI（XAI）评分归因与反事实敏感性推理：将综合评分按 50.0 基准严格拆解为 6 项正向/负向生物物理因子（满足总和守恒），并通过 4 类“假设优化”情景自动识别 #1 关键瓶颈与预期提分收益。',
        'Gemini 深度思维推理模式与可审计证据链：在服务端为 Gemini Agent 启用 ThinkingLevel（标准 / 深度思维）切换，并将 AF3 ipTM、共形区间与反事实瓶颈注入系统推理上下文，输出四阶段（结构-化学-安全-决策）可审计证据推理链。',
      ],
      ja: [
        'AlphaFold 3 準拠の複合体界面推論：ポケット pLDDT・PAE・充填率・誘導適合歪みから ipTM、pTM、AF3 ランキングスコア（0.8×ipTM + 0.2×pTM − 衝突ペナルティ）、歪み補正 ΔG、298 K Boltzmann ポーズ確率を算出。',
        'マルチモデル較正信頼度と 90% 共形予測区間：構造信頼・化学適用領域（AD）・熱力学優位性・安全性合意の 4 軸を統合し、較正信頼度、ΔG / LogS 90% 区間、推論ガードレール警告を表示。',
        '説明可能 AI（XAI）スコア寄与分解と反事実感度推論：総合スコアを基準点 50.0 からの 6 因子寄与へ厳密分解し、4 つの「もし改善したら」シナリオから最優先ボトルネックと予測改善幅をランク付け。',
        'Gemini 深層思考モードと監査可能エビデンス連鎖：ThinkingLevel（標準／深層思考）切替に対応し、AF3 ipTM・共形区間・ボトルネック情報を接地した 4 段階推論トレースを生成。',
      ],
      en: [
        'AlphaFold 3-style Complex Interface Inference: combines pocket pLDDT, interface PAE, cavity volume fill, and induced-fit strain to compute ipTM, pTM, AF3 Ranking Confidence (0.8×ipTM + 0.2×pTM − clash penalty), strain-adjusted ΔG, and 298 K Boltzmann pose probabilities.',
        'Multi-Model Calibrated Confidence & 90% Conformal Uncertainty Intervals: fuses Structural AF3 ipTM, Chemical Applicability Domain, Thermodynamic Dominance, and Safety Consensus into a 0–100% calibrated confidence score with 90% ΔG / LogS intervals and active scientific guardrails.',
        'Explainable AI (XAI) Score Attribution & Counterfactual Sensitivity: decomposes the composite score from a 50.0 baseline into 6 signed biophysical contributions (exact efficiency sum) and ranks 4 "What-If" levers to pinpoint the #1 bottleneck.',
        'Gemini Deep Thinking Mode & Auditable Chain-of-Evidence: integrates ThinkingLevel (Standard vs. Deep Thinking) grounded with AF3 ipTM, conformal intervals, and counterfactual bottlenecks, returning a structured 4-stage reasoning trace.',
      ],
    },
    modules: ['AF3 Complex Inference', 'Conformal Uncertainty', 'XAI Attribution', 'Gemini Deep Reasoning'],
    changes: [
      {
        kind: 'added',
        module: 'AF3 Complex Inference',
        text: {
          zh: '新增纯函数推理引擎（src/scientific/inferenceEngine.ts），计算蛋白-配体界面 ipTM、pTM、AF3 Ranking Confidence、口袋填充率、构象应变能校正 ΔG 与 298 K Boltzmann 构象系综概率，并接入 3D 分子对接工作室。',
          ja: '界面 ipTM・pTM・AF3 Ranking Confidence・ポケット充填率・歪み補正 ΔG・298 K Boltzmann 占有率を算出する純粋推論エンジンを実装し、3D ドッキングスタジオに統合。',
          en: 'Added pure inference engine (src/scientific/inferenceEngine.ts) computing protein-ligand ipTM, pTM, AF3 Ranking Confidence, cavity fill ratio, induced-fit strain-adjusted ΔG, and 298 K Boltzmann pose probabilities in 3D Docking Studio.',
        },
      },
      {
        kind: 'added',
        module: 'Conformal Uncertainty & XAI',
        text: {
          zh: '在性质预测页新增「多模型校准推理诊断」卡片，集成 4 维度置信度分解、ΔG / LogS 90% 共形不确定度区间、主动推理护栏预警、SHAP 正负贡献归因图与 4 项反事实“假设优化”敏感性排序。',
          ja: '物性予測ダッシュボードに「マルチモデル較正推論診断」カードを追加し、4 軸信頼度バー・90% 共形区間・推論ガードレール・SHAP 寄与グラフ・反事実感度ランキングを可視化。',
          en: 'Added Calibrated Inference Diagnostics Card in Prediction Dashboard featuring 4-pillar confidence fusion, 90% conformal ΔG/LogS intervals, active guardrails, diverging SHAP attribution bars, and counterfactual sensitivity cards.',
        },
      },
      {
        kind: 'enhanced',
        module: 'Gemini Deep Reasoning',
        text: {
          zh: '升级 /api/agent/report 与 /api/agent/chat 服务端推理管线：支持 ThinkingLevel（标准 / 深度思维）模式切换，注入 AF3 ipTM 与共形区间等量化推理上下文，并在科研报告页渲染 4 阶段可审计推理证据链。',
          ja: '/api/agent/report・/api/agent/chat に ThinkingLevel 切替と AF3 ipTM・共形区間・ボトルネック情報の接地を追加し、レポート画面に 4 段階の監査可能推論トレースを表示。',
          en: 'Upgraded /api/agent/report and /api/agent/chat with ThinkingLevel (Standard/Deep Thinking) toggle, AF3 ipTM/conformal/bottleneck grounding context, and a 4-stage auditable Chain-of-Evidence trace in Research Report.',
        },
      },
      {
        kind: 'validated',
        module: 'Inference Unit Tests',
        text: {
          zh: '新增推理引擎单元测试套件（验证 Boltzmann 概率归一化、AF3 排序公式、SHAP 归因总和守恒、反事实排序与三语字典对齐），并在无头浏览器中端到端验证全部新面板。',
          ja: 'Boltzmann 確率正規化・AF3 ランキング式・SHAP 総和保存・反事実ランキング・3 言語キー整合性を検証する単体テストを追加し、ブラウザ上で全パネルを検証。',
          en: 'Added unit tests validating Boltzmann probability normalization, AF3 ranking confidence formula, SHAP additive efficiency, counterfactual ranking, and trilingual key parity, plus live headless browser verification.',
        },
      },
    ],
  },
  {
    version: 'v1.4.0',
    date: '2026-12-11',
    timestamp: '2026-12-11 21:05 PST',
    releaseType: 'Minor',
    category: 'science',
    tag: {
      zh: '实时数据库与药物化学升级',
      ja: 'ライブ DB・創薬最適化強化',
      en: 'Live DB & MedChem Suite',
    },
    summary: {
      zh: '打通 PubChem / UniProt / PubMed 服务端实时检索代理，新增先导化合物 R-基团修饰模拟器、多靶点交叉选择性热力图矩阵，以及学术级 PDF 打印排版与标准 JSON 项目包导出/导入。',
      ja: 'PubChem・UniProt・PubMed ライブ検索プロキシを統合し、リード最適化 R-グループ修飾シミュレーター、マルチターゲット交差選択性マトリクス、PDF 印刷レイアウト、JSON 研究バンドル入出力を追加。',
      en: 'Integrated hardened live PubChem/UniProt/PubMed API proxies, Lead Optimization R-group modification simulator, Multi-Target Cross-Selectivity heatmap, academic PDF print layout, and validated JSON project bundle export/import.',
    },
    highlights: {
      zh: [
        '新增受控服务端实时生物医药代理（/api/external/pubchem、/api/external/uniprot、/api/external/pubmed），支持一键拉取真实药物 SMILES、载入任意人类 UniProt 靶点并增补最新 PMID 文献。',
        '分子探索器新增「先导化合物优化 · R-基团修饰模拟器」，自动生成氟代、羟基化、魔法甲基、增溶酰胺与生物电子等排类似物，实时对比 ΔMW、ΔcLogP、ΔLogS、ΔQED、ΔTox21 与 Δ对接亲和力。',
        '性质预测页新增「多靶点交叉选择性矩阵」，并行计算候选批次在多靶点上的结合自由能 ΔG 与选择性差值 ΔΔG，直观标记高选择性与脱靶警示。',
        '科研报告与历史档案新增学术级「打印 / 导出 PDF」排版及标准化 `.json` 项目包一键导出与校验恢复。',
      ],
      ja: [
        'サーバー側ライブ検索プロキシ（PubChem / UniProt / PubMed）を追加し、実在化合物 SMILES・任意のヒト標的・最新 PMID 文献を即時取得可能に。',
        '分子探索に「リード最適化 R-グループ修飾シミュレーター」を搭載し、フッ素化・ヒドロキシ化・等価体置換の Δ物性・Δドッキング ΔG を比較。',
        '物性予測に「マルチターゲット交差選択性マトリクス」を追加し、主標的と最強オフターゲットの ΔΔG から選択性と脱靶リスクを可視化。',
        '研究レポートの学術 PDF 印刷レイアウトと標準 JSON プロジェクトバンドルのエクスポート／検証付き復元を追加。',
      ],
      en: [
        'Added hardened server-side proxies (/api/external/pubchem, /api/external/uniprot, /api/external/pubmed) to fetch live compound SMILES, load any human UniProt protein target, and supplement live PMID citations.',
        'Added Lead Optimization R-Group Modification Simulator in Molecular Explorer computing ΔMW, ΔcLogP, ΔESOL LogS, ΔQED, ΔTox21, and ΔDocking ΔG across deterministic medchem analogs.',
        'Added Multi-Target Cross-Selectivity Heatmap in Prediction Dashboard computing on-target vs. strongest off-target ΔΔG and flagging off-target alerts.',
        'Added academic print-to-PDF styling and schema-validated JSON Research Project Bundle export & restore.',
      ],
    },
    modules: ['Live Biomed Proxy', 'Lead Optimization', 'Selectivity Matrix', 'PDF & JSON Bundle'],
    changes: [
      {
        kind: 'added',
        module: 'Live Biomedical Proxy',
        text: {
          zh: '新增 /api/external/pubchem、/api/external/uniprot、/api/external/pubmed 实时检索接口（严格域名白名单、查询清洗、8 秒超时与响应体大小上限），并支持任意实时 UniProt 靶点贯穿全流程预测与 AI 报告。',
          ja: 'ドメイン許可リスト・入力検証・タイムアウト制御付きの PubChem / UniProt / PubMed ライブプロキシ API を実装し、動的取得した UniProt 標的の全工程解析に対応。',
          en: 'Added allowlisted PubChem, UniProtKB, and NCBI PubMed proxy endpoints with query validation, timeouts, and payload caps, enabling end-to-end screening on live UniProt targets.',
        },
      },
      {
        kind: 'added',
        module: 'Lead Optimization',
        text: {
          zh: '在分子探索器上线 R-基团药物化学修饰模拟器（-F、-OH、-CH3、-OCH3、-CF3、-CONH2、Cl→F、酸→酰胺），支持一键载入对比或加入工作台候选队列。',
          ja: '分子探索ページに R-グループ構造修飾シミュレーターを追加し、類似体の 1 クリック詳細比較とワークスペース追加に対応。',
          en: 'Launched R-group medicinal chemistry analog simulator (-F, -OH, -CH3, -OCH3, -CF3, -CONH2, Cl→F, Acid→Amide) in Molecular Explorer with one-click inspect and workspace addition.',
        },
      },
      {
        kind: 'added',
        module: 'Selectivity Matrix',
        text: {
          zh: '在性质预测页新增多靶点交叉选择性热力图与 ΔΔG 脱靶评估引擎，支持自由切换对比靶点面板。',
          ja: '物性予測ダッシュボードに複数標的の親和性ヒートマップと ΔΔG オフターゲット評価パネルを追加。',
          en: 'Added Multi-Target Cross-Selectivity Heatmap and ΔΔG off-target alerting with interactive target panel toggles in Prediction Dashboard.',
        },
      },
      {
        kind: 'added',
        module: 'PDF & JSON Bundle',
        text: {
          zh: '新增科研报告 @media print 学术打印/导出 PDF 样式，以及含靶点、候选 SMILES、研究目标、AI 报告与对话记录的标准化 JSON 项目包导出与安全校验导入。',
          ja: '研究レポートの PDF 印刷最適化スタイルと、標的・候補 SMILES・AI レポート・チャット履歴を一体保存／検証復元できる JSON バンドル機能を実装。',
          en: 'Added print-ready academic PDF styling plus schema-versioned JSON Research Project Bundle export and validated import.',
        },
      },
    ],
  },
  {
    version: 'v1.3.1',
    date: '2026-12-11',
    timestamp: '2026-12-11 20:46 PST',
    releaseType: 'Patch',
    category: 'ui',
    tag: {
      zh: '产品档案页',
      ja: 'プロダクトページ',
      en: 'Product Page',
    },
    summary: {
      zh: '在导航栏末尾新增独立「产品档案（Product Page）」页面，提供完整产品能力矩阵、语义化版本号追踪、可筛选的纵向迭代时间线与 CHANGELOG 一键导出。',
      ja: 'ナビゲーション末尾に専用の「プロダクトページ」を新設し、製品概要・セマンティックバージョン履歴・検索可能なリリース年表・CHANGELOG エクスポートを提供。',
      en: 'Launched a dedicated Product Page at the end of the top navigation with product pillars, searchable chronological release timeline, structured change badges, and CHANGELOG export.',
    },
    highlights: {
      zh: [
        '新增独立 Product Page（导航栏末位），集中展示产品核心能力、版本统计指标与纵向时间线。',
        '支持按模块类别筛选与关键词检索每一次版本变更，支持一键导出完整 Markdown 版 CHANGELOG。',
        '页脚版本号支持点击直达产品档案与版本时间线，全站三语（中/日/英）同步生效。',
      ],
      ja: [
        'ナビゲーション末尾に独立したプロダクトページを配置し、主要機能とバージョン年表を一元化。',
        'カテゴリ絞り込み・キーワード検索・Markdown CHANGELOG エクスポート機能を搭載。',
        'フッターのバージョン番号クリックでプロダクト年表へ即座に遷移可能（日英中対応）。',
      ],
      en: [
        'Added dedicated Product Page as the final navigation tab featuring product overview KPIs and chronological version timeline.',
        'Added category filter chips, keyword search across all releases, and one-click CHANGELOG Markdown export.',
        'Linked the footer version badge directly to the Product Page across Chinese, Japanese, and English locales.',
      ],
    },
    modules: ['Product Page', 'TopBar', 'CHANGELOG.md', 'i18n'],
    changes: [
      {
        kind: 'added',
        module: 'Product Page',
        text: {
          zh: '上线独立「产品档案」视图，按时间倒序记录每一次迭代的版本号、时间戳、受影响模块与变更条目。',
          ja: 'バージョン番号・日時・影響モジュール・詳細変更項目を時系列で一覧できる独立プロダクトページを追加。',
          en: 'Added dedicated Product Page presenting every version number, timestamp, impacted modules, and itemized change logs in reverse chronological order.',
        },
      },
      {
        kind: 'added',
        module: 'Release Search & Export',
        text: {
          zh: '新增版本分类筛选（算法科研 / 靶点扩展 / 平台工程 / 产品界面）、实时关键词搜索与 Markdown 格式 CHANGELOG 导出。',
          ja: 'カテゴリフィルタ・リアルタイム検索・Markdown 形式 CHANGELOG ダウンロード機能を実装。',
          en: 'Added release category filters, instant keyword search, and one-click Markdown CHANGELOG download.',
        },
      },
      {
        kind: 'enhanced',
        module: 'Navigation & Footer',
        text: {
          zh: '在顶部主导航最右侧新增「产品档案」入口，页脚版本号升级为可点击跳转链接。',
          ja: '上部ナビゲーション末尾に「プロダクト」タブを追加し、フッターのバージョン表示から直接遷移可能に改善。',
          en: 'Appended the Product tab to the end of the main navigation and linked the footer version badge to jump straight to the timeline.',
        },
      },
    ],
  },
  {
    version: 'v1.3.0',
    date: '2026-12-11',
    timestamp: '2026-12-11 20:38 PST',
    releaseType: 'Minor',
    category: 'science',
    tag: {
      zh: '算法与可视化升级',
      ja: 'アルゴリズム・可視化強化',
      en: 'Science & Viz',
    },
    summary: {
      zh: '新增 AlphaFold DB 结构置信度/PAE 3D 可视化、多目标帕累托最优筛选、Morgan 指纹 Tanimoto SAR 聚类与跨靶点历史快照深度对比。',
      ja: 'AlphaFold DB 構造信頼度・PAE 3D 可視化、多目的パレート最適分析、Morgan 指紋 Tanimoto SAR クラスタリング、および異標的スナップショット並列比較を追加。',
      en: 'Added AlphaFold DB pLDDT/PAE 3D confidence visualization, multi-objective Pareto Front optimization, Morgan Tanimoto SAR clustering, and cross-target snapshot comparison.',
    },
    highlights: {
      zh: [
        '3D 对接工作台新增 AlphaFold pLDDT 分段着色切换、16×16 PAE 预测对齐误差热力图，以及直达 AlphaFold DB / UniProt / RCSB PDB 官方条目外链。',
        '性质预测页新增 ESOL 水溶性 × QED 类药性 × 安全性三维投影帕累托前沿散点图，自动识别 Front 1 非支配最优候选分子。',
        '性质预测页新增 2048-bit Morgan 指纹 Tanimoto 相似度热力图、可调阈值骨架聚类与两两 SAR 性质差值及构性悬崖提醒。',
        '历史对比页支持直接与当前工作台实时快照对比，新增共有分子排名变动追踪、跨靶点前三梯队对比、AI 报告与 RAG 文献覆盖差异及 Markdown 对比导出。',
      ],
      ja: [
        '3D ドッキング画面に AlphaFold pLDDT 信頼度着色切替、16×16 PAE ヒートマップ、公式 AlphaFold DB / UniProt / RCSB PDB リンクを追加。',
        '物性予測ダッシュボードに ESOL 水溶性 × QED × 安全性の多目的パレート最適フロンティア散布図を追加し、Front 1 非劣解を自動抽出。',
        '2048-bit Morgan フィンガープリントによる Tanimoto 類似度ヒートマップ、骨格クラスタリング、分子ペア SAR 物性差分および物性クリフ警告を実装。',
        '履歴比較ページで現在の実行中スナップショットとの即時比較、共通分子の順位変動、異標的トップ3並列比較、Markdown 比較レポート出力に対応。',
      ],
      en: [
        '3D Docking Studio: AlphaFold pLDDT confidence color mode, interactive 16×16 PAE heatmap, domain confidence table, and direct AlphaFold DB / UniProt / RCSB PDB links.',
        'Prediction Dashboard: Multi-objective Pareto Front SVG scatter plot across ESOL LogS, QED, and Safety (1 − Tox21) identifying Front 1 non-dominated leads.',
        'Prediction Dashboard: Pairwise 2048-bit Morgan Tanimoto similarity heatmap, adjustable single-linkage scaffold clusters, and pairwise SAR property delta / property-cliff inspector.',
        'History Comparison: Live active-run comparison, shared-candidate rank shifts, cross-target Top-3 lead comparison, AI report & RAG evidence diff, and Markdown export.',
      ],
    },
    modules: ['3D Docking', 'AlphaFold Confidence', 'Pareto Front', 'Tanimoto SAR', 'History Diff'],
    changes: [
      {
        kind: 'added',
        module: '3D Docking Studio',
        text: {
          zh: '新增 AlphaFold DB v4 pLDDT 残基置信度 3D 着色模式（>90 / 70–90 / 50–70 / <50）、16×16 PAE 热力图与官方数据库外链。',
          ja: 'AlphaFold DB v4 の pLDDT 信頼度 3D 着色切替、16×16 PAE ヒートマップ、公式 DB リンクを追加。',
          en: 'Added AlphaFold DB v4 pLDDT confidence 3D color mode, interactive 16×16 PAE heatmap, and official DB links.',
        },
      },
      {
        kind: 'added',
        module: 'Prediction Dashboard',
        text: {
          zh: '新增多目标帕累托最优（Pareto Front）三维投影散点图与 Morgan 指纹 Tanimoto 相似度热力图、骨架聚类及构性悬崖检测。',
          ja: '多目的パレート最適フロンティア散布図と Morgan Tanimoto 類似度ヒートマップ・骨格クラスタリング・物性クリフ検出を実装。',
          en: 'Added multi-objective Pareto Front scatter plot and Morgan Tanimoto similarity heatmap with scaffold clustering and property-cliff alerts.',
        },
      },
      {
        kind: 'enhanced',
        module: 'History Comparison',
        text: {
          zh: '支持将已保存快照直接与当前实时研究并排对比，新增共有分子排名变动表、跨靶点榜首前三梯队对比与 Markdown 对比导出。',
          ja: '保存済みスナップショットと現在実行中の研究を即時並列比較でき、順位変動・異標的トップ3・Markdown 出力に対応。',
          en: 'Enabled live-run vs saved-snapshot comparison with shared-candidate rank shifts, cross-target Top-3 diffs, and Markdown export.',
        },
      },
      {
        kind: 'validated',
        module: 'Unit Tests & Browser QA',
        text: {
          zh: '新增 4 项算法与多语完整性单元测试（总计 25/25 通过），并完成全功能无头浏览器可视化回归验证。',
          ja: 'アルゴリズムおよび3言語キー整合性のユニットテストを追加（計 25/25 合格）、実ブラウザ視覚検証を完了。',
          en: 'Added 4 unit tests covering AlphaFold profiles, Pareto domination, Tanimoto SAR, and i18n parity (25/25 passing) with headless browser verification.',
        },
      },
    ],
  },
  {
    version: 'v1.2.0',
    date: '2026-12-11',
    timestamp: '2026-12-11 07:38 PST',
    releaseType: 'Minor',
    category: 'targets',
    tag: {
      zh: '疾病靶点扩展 · T2DM',
      ja: '標的拡張 · 2型糖尿病',
      en: 'Targets · T2DM',
    },
    summary: {
      zh: '通过 PubMed / GWAS / MODY 文献调研引入遗传性 2 型糖尿病（T2DM）三大潜在蛋白靶点（GCK、PPAR-γ、GLP-1R）及 10 个验证配体库，并默认启动 GCK 研究。',
      ja: 'PubMed / GWAS / MODY 調査に基づき遺伝性 2 型糖尿病（T2DM）の検証済み 3 標的（GCK・PPAR-γ・GLP-1R）と 10 リガンドを統合し、GCK 研究を既定起動に設定。',
      en: 'Researched and integrated 3 genetically validated Type 2 Diabetes protein targets (GCK, PPAR-γ, GLP-1R) with 10 PubChem ligands, 4 PubMed RAG documents, and target-specific 3D pockets.',
    },
    highlights: {
      zh: [
        '新增 GCK (P35557 / 4IXC)、PPARG (P37231 / 2PRG)、GLP1R (P43220 / 6XOX) 三个 T2DM 靶点及其专属 3D 结合口袋残基模板。',
        '导入 Dorzagliatin、Piragliatin、TTP399、Pioglitazone、Rosiglitazone、Danuglipron 等 10 个验证配体与 4 篇 PubMed 文献片段。',
      ],
      ja: [
        'GCK (P35557 / 4IXC)・PPARG (P37231 / 2PRG)・GLP1R (P43220 / 6XOX) と専用 3D 結合ポケット残基テンプレートを追加。',
        'Dorzagliatin・Piragliatin・Pioglitazone・Danuglipron など検証済み 10 分子と PubMed 根拠文献 4 件を収録。',
      ],
      en: [
        'Added GCK (P35557 / 4IXC), PPARG (P37231 / 2PRG), and GLP1R (P43220 / 6XOX) with target-specific 3D binding pocket residues.',
        'Added 10 verified PubChem canonical SMILES ligands (Dorzagliatin, Piragliatin, TTP399, Pioglitazone, Rosiglitazone, Danuglipron, etc.) and 4 PubMed RAG records.',
      ],
    },
    modules: ['Target Datasets', '3D Binding Pockets', 'Scientific RAG', 'i18n'],
    changes: [
      {
        kind: 'added',
        module: 'T2DM Targets & Ligands',
        text: {
          zh: '新增 GCK（变构口袋 Arg63/Tyr214/Tyr215/Val455）、PPAR-γ（Pro12Ala / PDB 2PRG）、GLP-1R（Cryo-EM PDB 6XOX）及 10 个 PubChem 验证小分子。',
          ja: 'GCK（PDB 4IXC）・PPAR-γ（PDB 2PRG）・GLP-1R（Cryo-EM 6XOX）と検証済み PubChem 10 分子・4 件の PubMed 根拠文献を追加。',
          en: 'Added GCK (PDB 4IXC), PPAR-γ (PDB 2PRG), and GLP-1R (Cryo-EM PDB 6XOX) along with 10 verified PubChem ligands and 4 PubMed RAG documents.',
        },
      },
      {
        kind: 'validated',
        module: 'Live GCK Study',
        text: {
          zh: '在 AI Labs 中完整运行 GCK 靶点多 Agent 筛选、3D 变构对接（Piragliatin ΔG -10.11 kcal/mol）与 Gemini 可溯源科研报告生成。',
          ja: 'GCK 標的のマルチ Agent 解析・3D ドッキング（Piragliatin ΔG -10.11 kcal/mol）・Gemini 科研レポート生成を実機検証。',
          en: 'Executed full live GCK research workflow, 3D allosteric docking (Piragliatin ΔG -10.11 kcal/mol), and grounded Gemini report synthesis.',
        },
      },
    ],
  },
  {
    version: 'v1.1.0',
    date: '2026-12-11',
    timestamp: '2026-12-11 06:50 PST',
    releaseType: 'Minor',
    category: 'platform',
    tag: {
      zh: '云端持久化 · 三语 · 3D',
      ja: '3言語・Firestore・3D',
      en: 'Cloud · i18n · 3D',
    },
    summary: {
      zh: '上线中/日/英三语一键切换、Cloud Firestore 研究历史持久化、批量 CSV/SMILES 导入、Three.js 3D 分子对接、Scientific Agent 科研对话与 GCP + Python AI4S 仓库工程文件。',
      ja: '日英中 3 言語切替、Cloud Firestore 履歴永続化、CSV/SMILES 一括読込、Three.js 3D ドッキング、Scientific Agent 対話、GCP・Python AI4S 構成を実装。',
      en: 'Launched trilingual UI (zh/ja/en), Cloud Firestore persistence, batch CSV/SMILES import, Three.js 3D docking, Scientific Agent chat, and GCP/Python AI4S engineering assets.',
    },
    highlights: {
      zh: [
        '支持中/日/英一键切换，接入 Google 登录与 ownerId 隔离的 Cloud Firestore 数据库。',
        '内置 Three.js WebGL 3D 分子对接工作台、多轮 Scientific Agent 科研对话，以及 Dockerfile / Cloud Run / Python RDKit+DeepChem+ADK 目录。',
      ],
      ja: [
        '日本語・英語・中国語の即時切替と Google ログイン連携 Cloud Firestore 履歴保存を実装。',
        'Three.js 3D ドッキング、マルチターン Scientific Agent 対話、Cloud Run・Python AI4S 構成一式を整備。',
      ],
      en: [
        'Single-button Chinese / Japanese / English locale switcher and owner-scoped Cloud Firestore persistence with Google Sign-In.',
        'Added Three.js WebGL 3D docking studio, multi-turn Scientific Agent chat, and Dockerfile / Cloud Run / Python RDKit+DeepChem+ADK codebase.',
      ],
    },
    modules: ['Cloud Firestore', 'Three.js 3D', 'Batch CSV/SMILES', 'Agent Chat', 'GCP & Python AI4S'],
    changes: [
      {
        kind: 'added',
        module: 'Cloud Firestore & Auth',
        text: {
          zh: '接入 Firebase Auth（Google 登录）与 Cloud Firestore 数据库，编写 ownerId 严格隔离的 firestore.rules 及自动化安全规则测试。',
          ja: 'Firebase Auth・Cloud Firestore を統合し、ownerId 隔離のセキュリティルールと自動検証テストを整備。',
          en: 'Provisioned Firebase Auth & Cloud Firestore with owner-scoped firestore.rules and automated security rule tests.',
        },
      },
      {
        kind: 'added',
        module: '3D Docking & Scientific Agent',
        text: {
          zh: '新增 Three.js WebGL 3D 结合口袋对接工作台、批量 CSV/SMILES 校验导入器与多轮可引用 Scientific Agent 科研对话。',
          ja: 'Three.js WebGL 3D ドッキング画面・CSV/SMILES 一括インポート・根拠引用付き Scientific Agent チャットを追加。',
          en: 'Added Three.js WebGL 3D molecular docking studio, batch CSV/SMILES importer, and grounded multi-turn Scientific Agent chat.',
        },
      },
      {
        kind: 'added',
        module: 'Trilingual i18n & GCP/Python',
        text: {
          zh: '实现中文/日本語/English 一键切换，并补全 README、Dockerfile、Cloud Run 部署脚本、BigQuery DDL 与 python_ai4s（ADK+RDKit+DeepChem）实战代码。',
          ja: '中/日/英 3言語切替と README・Dockerfile・Cloud Run スクリプト・BigQuery DDL・Python AI4S コード一式を整備。',
          en: 'Implemented trilingual zh/ja/en switching and added README, Dockerfile, Cloud Run deploy script, BigQuery DDL, and python_ai4s microservices.',
        },
      },
    ],
  },
  {
    version: 'v1.0.0',
    date: '2026-12-11',
    timestamp: '2026-12-11 05:30 PST',
    releaseType: 'Major',
    category: 'platform',
    tag: {
      zh: '初始版本 · 旺财工作室',
      ja: '初回リリース',
      en: 'Initial Release',
    },
    summary: {
      zh: '旺财工作室 DrugDiscovery AI Platform 首个完整版本发布，建立多 Agent 科研编排、2D 分子探索器、ESOL/Tox21/ADMET 性质预测与 Gemini 可溯源科研报告工作台。',
      ja: '旺財スタジオ DrugDiscovery AI Platform 初回リリース。マルチ Agent 基盤・2D 分子探索・ESOL/Tox21/ADMET 予測・Gemini 科研レポート基盤を構築。',
      en: 'Initial release of Wangcai Studio DrugDiscovery AI Platform with multi-agent orchestration, 2D molecular explorer, ESOL/Tox21/ADMET predictions, and grounded Gemini reports.',
    },
    highlights: {
      zh: [
        '搭建 2D SMILES 确定性解析与 Lipinski/QED 描述符引擎、ESOL 水溶性与 Tox21 多端点毒性预测、Scientific RAG 证据检索与 Gemini 科研报告。',
      ],
      ja: [
        '2D SMILES 解析・記述子計算エンジン、ESOL/Tox21/ADMET 予測、Scientific RAG、Gemini 科研レポート生成を実装。',
      ],
      en: [
        'Built deterministic 2D SMILES parser & descriptors, ESOL/Tox21/ADMET prediction dashboard, PubMed/ChEMBL Scientific RAG, and Gemini research synthesis.',
      ],
    },
    modules: ['Multi-Agent Workspace', 'SMILES Engine', 'ESOL/Tox21/ADMET', 'Gemini Report', 'Brand Logo'],
    changes: [
      {
        kind: 'added',
        module: 'Core AI4S Platform',
        text: {
          zh: '上线「旺财工作室」品牌标识与 5 大基础视图：研究工作台、分子探索器、性质预测仪表盘、AI 科研报告与平台路线图。',
          ja: '「旺財スタジオ」ブランドロゴと5つの主要ビュー（研究ワークベンチ・分子探索・物性予測・AIレポート・プラットフォーム）を公開。',
          en: 'Launched Wangcai Studio branding and 5 core workspaces: Research Workspace, Molecular Explorer, Prediction Dashboard, AI Research Report, and Platform Roadmap.',
        },
      },
      {
        kind: 'added',
        module: 'Cheminformatics & ML',
        text: {
          zh: '实现纯 TypeScript SMILES 解析器、2D 化学结构渲染、Morgan 指纹、Delaney ESOL 溶解度模型、Tox21 结构警示与 BOILED-Egg ADMET 雷达图。',
          ja: 'TypeScript 製 SMILES パーサ・2D 構造描画・Morgan 指紋・ESOL 溶解度・Tox21 毒性スクリーニング・ADMET レーダーを実装。',
          en: 'Built deterministic SMILES parser, 2D structure renderer, Morgan fingerprints, Delaney ESOL solubility, Tox21 alerts, and BOILED-Egg ADMET radar.',
        },
      },
    ],
  },
];

export const VERSION_SECTION_COPY: Record<
  Locale,
  { title: string; subtitle: string; currentLabel: string }
> = {
  zh: {
    title: '版本更新记录 (Version Up Notes)',
    subtitle: '记录平台从 v1.0.0 至当前版本的完整科研能力迭代与工程升级轨迹',
    currentLabel: '当前版本',
  },
  ja: {
    title: 'バージョンアップ履歴 (Version Up Notes)',
    subtitle: 'v1.0.0 から現行リリースまでの機能拡張・計算科学アップデート履歴',
    currentLabel: '現行バージョン',
  },
  en: {
    title: 'Version Up Notes (Release History)',
    subtitle: 'Tracks platform milestones and scientific feature upgrades from v1.0.0 to the current release',
    currentLabel: 'Current Version',
  },
};

export function buildFullChangelogMarkdown(locale: Locale): string {
  const lines: string[] = [
    `# DrugDiscovery AI Platform — Version Up Notes (${APP_VERSION})`,
    '',
  ];
  for (const note of VERSION_UP_NOTES) {
    lines.push(`## ${note.version} (${note.timestamp}) — ${note.tag[locale]}`);
    lines.push('', note.summary[locale], '');
    for (const ch of note.changes) {
      lines.push(`- **[${ch.kind.toUpperCase()} · ${ch.module}]** ${ch.text[locale]}`);
    }
    lines.push('');
  }
  return lines.join('\n');
}
