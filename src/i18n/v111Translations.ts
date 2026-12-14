import type { Locale } from './types';

export interface V111Copy {
  humanDose: {
    title: string;
    subtitle: string;
    calibratedBadge: string;
    qdDoseLabel: string;
    bidDoseLabel: string;
    fihStartLabel: string;
    tiLabel: string;
    clHumanLabel: string;
    fuPlasmaLabel: string;
    bioavailLabel: string;
    halfLifeLabel: string;
    ic90Label: string;
    cmaxFreeLabel: string;
    regimenLabel: string;
    verdictReady: string;
    verdictOptimize: string;
    verdictRisk: string;
    sensitivityTitle: string;
    leverPotency: string;
    leverClearance: string;
    leverBioavail: string;
    matrixHeaderMol: string;
    matrixHeaderQd: string;
    matrixHeaderTi: string;
    matrixHeaderVerdict: string;
    disclaimer: string;
  };
  sketcher: {
    riskHighlightTitle: string;
    togglePains: string;
    toggleCyp: string;
    toggleHerg: string;
    noRisksDetected: string;
    fragmentBarTitle: string;
    fragmentBarSubtitle: string;
    undoBtn: string;
    resetParentBtn: string;
    appliedPrefix: string;
    deltaMw: string;
    deltaLogP: string;
    deltaLogS: string;
  };
  chembl: {
    title: string;
    subtitle: string;
    searchPlaceholder: string;
    searchBtn: string;
    searchingBtn: string;
    quickTargetBtn: string;
    colCompound: string;
    colAssay: string;
    colValue: string;
    colPchembl: string;
    colYear: string;
    colAction: string;
    importWetLabBtn: string;
    importedBadge: string;
    inspectBtn: string;
    emptyPrompt: string;
    noResults: string;
    sourceNote: string;
    exportFullMatrixBtn: string;
  };
  auditAnalytics: {
    trendTitle: string;
    trendSubtitle: string;
    deviceTitle: string;
    timezoneTitle: string;
    anomalyClearTitle: string;
    anomalyClearDesc: string;
    anomalyAlertTitle: string;
    anomalyBurst: string;
    anomalyBot: string;
    anomalyMultiIp: string;
    dateFromLabel: string;
    dateToLabel: string;
    clearDatesBtn: string;
    userDirectoryTitle: string;
    userDirectorySubtitle: string;
    userDirColUser: string;
    userDirColRole: string;
    userDirColIp: string;
    userDirColLogins: string;
    userDirColLastSeen: string;
    userDirEmpty: string;
  };
}

export const V111_COPY: Record<Locale, V111Copy> = {
  zh: {
    humanDose: {
      title: '人体首次给药剂量（FIH）与治疗窗（TI）转化预测',
      subtitle: '基于 Well-Stirred 肝脏清除模型、血浆游离分数 fu,p、口服生物利用度 F% 与游离靶点覆盖度推算预计人体日剂量',
      calibratedBadge: '已接入湿实验 Ki 校准',
      qdDoseLabel: '预计人体 QD 日剂量',
      bidDoseLabel: '预计人体 BID 日剂量',
      fihStartLabel: 'FIH 推荐起始剂量',
      tiLabel: '综合安全治疗指数 (TI)',
      clHumanLabel: '预测人体清除率 CL_h',
      fuPlasmaLabel: '血浆游离分数 fu,p',
      bioavailLabel: '预测口服生物利用度 F%',
      halfLifeLabel: '预测消除半衰期 t½',
      ic90Label: '目标游离覆盖 IC90',
      cmaxFreeLabel: '有效剂量游离 Cmax',
      regimenLabel: '推荐给药方案',
      verdictReady: '具备临床剂量可行性',
      verdictOptimize: '建议优化剂量 / 清除率',
      verdictRisk: '高剂量 / 窄窗风险',
      sensitivityTitle: '降剂量灵敏度杠杆（模拟单参数改进后的预计 QD 日剂量）',
      leverPotency: '药效提升 2 倍 (Ki 减半)',
      leverClearance: '降低肝微粒体清除率 40%',
      leverBioavail: '口服生物利用度 F% +15%',
      matrixHeaderMol: '候选分子',
      matrixHeaderQd: '预计 QD (mg/d)',
      matrixHeaderTi: '治疗窗 TI',
      matrixHeaderVerdict: '转化评估',
      disclaimer: '说明：FIH 剂量与治疗指数为早期临床前异速生长与 Well-Stirred 估算模型，正式申报前需经大鼠/犬 PK、肝细胞清除及 GLP 毒理实验验证。',
    },
    sketcher: {
      riskHighlightTitle: '2D 原子级风险基团高亮',
      togglePains: 'PAINS 警示',
      toggleCyp: 'CYP 代谢软点',
      toggleHerg: 'hERG 药效团',
      noRisksDetected: '当前结构未检出显著高危原子基团',
      fragmentBarTitle: '交互式药化片段一键改构',
      fragmentBarSubtitle: '点击下方常用药化取代基或环系直接拼接到当前结构，实时对比 ΔMW / ΔcLogP / ΔLogS 并同步刷新 2D 拓扑',
      undoBtn: '撤销上一步',
      resetParentBtn: '还原初始分子',
      appliedPrefix: '已拼接',
      deltaMw: 'ΔMW',
      deltaLogP: 'ΔcLogP',
      deltaLogS: 'ΔLogS',
    },
    chembl: {
      title: 'ChEMBL 真实文献实验活性（IC50 / Ki）实时检索',
      subtitle: '直连欧洲生物信息研究所 ChEMBL REST API，检索真实报道的靶点/化合物湿实验活性并与平台预测对照',
      searchPlaceholder: '输入靶点基因（如 EGFR、BRAF、DPP4、GCK）或化合物英文名...',
      searchBtn: '检索 ChEMBL',
      searchingBtn: '检索中...',
      quickTargetBtn: '按当前靶点检索',
      colCompound: 'ChEMBL 分子 / SMILES',
      colAssay: '指标类型',
      colValue: '实验活性 (nM)',
      colPchembl: 'pChEMBL',
      colYear: '年份',
      colAction: '联动操作',
      importWetLabBtn: '同步至湿实验校准',
      importedBadge: '已同步校准',
      inspectBtn: '2D 探索',
      emptyPrompt: '点击“按当前靶点检索”或输入英文靶点/化合物名，实时获取 ChEMBL 文献实验 IC50/Ki 数据。',
      noResults: '未在 ChEMBL 检索到匹配的纳摩尔级实测活性记录，请尝试其他英文基因符号或药物名。',
      sourceNote: '数据实时来自 EBI ChEMBL 公开数据库（仅作科研比对参考）。',
      exportFullMatrixBtn: '导出全量多维评估矩阵 CSV',
    },
    auditAnalytics: {
      trendTitle: '近 12 小时访问与登录趋势（UTC）',
      trendSubtitle: '按小时聚合当前授权范围内的访问与登录事件数量',
      deviceTitle: '终端设备分布',
      timezoneTitle: '访客时区 / 区域分布',
      anomalyClearTitle: '未检测到异常访问行为',
      anomalyClearDesc: '当前观察窗口内访问频率与来源行为正常，无短时突发洪峰告警。',
      anomalyAlertTitle: '安全审计异常提醒',
      anomalyBurst: '5 分钟内短时高频访问突发',
      anomalyBot: '检测到自动化脚本 / CLI 访问终端',
      anomalyMultiIp: '单一账号出现多 IP 切换访问',
      dateFromLabel: '开始日期',
      dateToLabel: '结束日期',
      clearDatesBtn: '清空日期',
      userDirectoryTitle: '已注册研究员账号目录（管理员视图）',
      userDirectorySubtitle: '来自 Cloud Firestore /users 集合的实名认证研究者档案（最多展示最近 50 位）',
      userDirColUser: '研究者 / 邮箱',
      userDirColRole: '权限角色',
      userDirColIp: '最近登录 IP',
      userDirColLogins: '累计登录',
      userDirColLastSeen: '最近登录时间',
      userDirEmpty: '云端暂未收录已登录研究员档案。',
    },
  },
  ja: {
    humanDose: {
      title: 'ヒト初回投与量（FIH）＆ 治療域（TI）予測',
      subtitle: 'Well-Stirred 肝クリアランスモデル・血漿非結合分率 fu,p・経口バイオアベイラビリティ F% から予測ヒト日用量を算出',
      calibratedBadge: 'ウェット実験 Ki 校正済',
      qdDoseLabel: '予測ヒト QD 日用量',
      bidDoseLabel: '予測ヒト BID 日用量',
      fihStartLabel: 'FIH 推奨開始用量',
      tiLabel: '治療指数 (TI)',
      clHumanLabel: '予測ヒト肝 CL_h',
      fuPlasmaLabel: '血漿非結合率 fu,p',
      bioavailLabel: '予測経口 F%',
      halfLifeLabel: '予測半減期 t½',
      ic90Label: '目標非結合 IC90',
      cmaxFreeLabel: '有効時遊離 Cmax',
      regimenLabel: '推奨用法',
      verdictReady: '臨床用量として有望',
      verdictOptimize: '用量・クリアランス最適化推奨',
      verdictRisk: '高用量・狭治療域リスク',
      sensitivityTitle: '用量低減感度シミュレーション（単一改善時の予測 QD 用量）',
      leverPotency: '活性 2 倍向上 (Ki 半減)',
      leverClearance: '肝固有クリアランス 40% 低減',
      leverBioavail: '経口バイオアベイラビリティ +15%',
      matrixHeaderMol: '候補分子',
      matrixHeaderQd: '予測 QD (mg/d)',
      matrixHeaderTi: '治療域 TI',
      matrixHeaderVerdict: '臨床判定',
      disclaimer: '注記：本モデルは早期前臨床スケーリング推定値であり、IND 申請前には動物 PK・肝細胞代謝・GLP 毒性試験による検証が必要です。',
    },
    sketcher: {
      riskHighlightTitle: '2D 原子レベルのリスク構造ハイライト',
      togglePains: 'PAINS 警告',
      toggleCyp: 'CYP 代謝部位',
      toggleHerg: 'hERG ファーマコフォア',
      noRisksDetected: '顕著な高リスク原子モチーフは検出されませんでした',
      fragmentBarTitle: 'ワンクリック薬化学フラグメント改変',
      fragmentBarSubtitle: '代表的な置換基・環系をクリックして構造を即時改変し、ΔMW / ΔcLogP / ΔLogS をリアルタイム確認できます',
      undoBtn: '1 つ戻す',
      resetParentBtn: '元の分子に戻す',
      appliedPrefix: '導入済',
      deltaMw: 'ΔMW',
      deltaLogP: 'ΔcLogP',
      deltaLogS: 'ΔLogS',
    },
    chembl: {
      title: 'ChEMBL 実測バイオアッセイ（IC50 / Ki）リアルタイム検索',
      subtitle: 'EBI ChEMBL REST API と接続し、論文報告済みの実測活性データを検索して予測値と比較・校正へ連携',
      searchPlaceholder: '標的遺伝子（EGFR, BRAF, DPP4, GCK）または化合物名を入力...',
      searchBtn: 'ChEMBL 検索',
      searchingBtn: '検索中...',
      quickTargetBtn: '現在の標的で検索',
      colCompound: 'ChEMBL 分子 / SMILES',
      colAssay: '指標',
      colValue: '実測値 (nM)',
      colPchembl: 'pChEMBL',
      colYear: '年',
      colAction: '操作',
      importWetLabBtn: 'ウェット校正へ反映',
      importedBadge: '反映済',
      inspectBtn: '2D 探索',
      emptyPrompt: '「現在の標的で検索」を押すか英語名を入力すると ChEMBL の実測 IC50/Ki を取得します。',
      noResults: '該当する実測活性レコードが見つかりませんでした。別の遺伝子記号や薬剤名をお試しください。',
      sourceNote: 'EBI ChEMBL 公開 API よりリアルタイム取得。',
      exportFullMatrixBtn: '全候補・多軸評価マトリクス CSV 出力',
    },
    auditAnalytics: {
      trendTitle: '直近 12 時間のアクセス・ログイントレンド（UTC）',
      trendSubtitle: '閲覧権限スコープ内の時間帯別イベント集計',
      deviceTitle: '端末タイプ内訳',
      timezoneTitle: 'タイムゾーン / 地域分布',
      anomalyClearTitle: '異常アクセスは検出されていません',
      anomalyClearDesc: '直近の監視ウィンドウ内で短時間バーストや異常な挙動は見られません。',
      anomalyAlertTitle: 'セキュリティ監査アラート',
      anomalyBurst: '5 分以内の高頻度アクセス急増を検知',
      anomalyBot: '自動スクリプト / CLI 端末からのアクセスを検知',
      anomalyMultiIp: '同一アカウントでの複数 IP 切替を検知',
      dateFromLabel: '開始日',
      dateToLabel: '終了日',
      clearDatesBtn: '日付クリア',
      userDirectoryTitle: '登録研究者ディレクトリ（管理者専用）',
      userDirectorySubtitle: 'Cloud Firestore /users コレクションの認証済みアカウント一覧（最大 50 件）',
      userDirColUser: '研究者 / メール',
      userDirColRole: '権限',
      userDirColIp: '最終ログイン IP',
      userDirColLogins: 'ログイン回数',
      userDirColLastSeen: '最終ログイン時刻',
      userDirEmpty: 'クラウドに登録済みの研究者プロフィールはまだありません。',
    },
  },
  en: {
    humanDose: {
      title: 'FIH Human Dose & Therapeutic Index (TI) Translation',
      subtitle: 'Well-Stirred hepatic clearance, unbound plasma fraction (fu,p), oral F%, and free target coverage estimation of clinical daily dose',
      calibratedBadge: 'Wet-Lab Ki Calibrated',
      qdDoseLabel: 'Predicted Human QD Dose',
      bidDoseLabel: 'Predicted Human BID Dose',
      fihStartLabel: 'FIH Safe Starting Dose',
      tiLabel: 'Therapeutic Index (TI)',
      clHumanLabel: 'Predicted Human CL_h',
      fuPlasmaLabel: 'Plasma Unbound fu,p',
      bioavailLabel: 'Predicted Oral F%',
      halfLifeLabel: 'Predicted Half-Life t½',
      ic90Label: 'Target Free IC90',
      cmaxFreeLabel: 'Efficacious Free Cmax',
      regimenLabel: 'Suggested Regimen',
      verdictReady: 'Clinically Feasible',
      verdictOptimize: 'Optimize Dose / CL',
      verdictRisk: 'High Dose / Narrow TI',
      sensitivityTitle: 'Dose-Reduction Sensitivity Levers (Projected QD Daily Dose)',
      leverPotency: '2× Potency Gain (Halve Ki)',
      leverClearance: '40% Lower Hepatic CL_int',
      leverBioavail: '+15% Oral Bioavailability F%',
      matrixHeaderMol: 'Candidate',
      matrixHeaderQd: 'Est. QD (mg/d)',
      matrixHeaderTi: 'TI Margin',
      matrixHeaderVerdict: 'Translation',
      disclaimer: 'Note: Early preclinical well-stirred / allometric projection. Experimental hepatocyte CL, animal PK, and GLP toxicology are required prior to IND.',
    },
    sketcher: {
      riskHighlightTitle: '2D Atom-Level Risk Highlighting',
      togglePains: 'PAINS Alerts',
      toggleCyp: 'CYP Soft-Spots',
      toggleHerg: 'hERG Pharmacophore',
      noRisksDetected: 'No high-liability atomic motifs flagged on this structure',
      fragmentBarTitle: 'Interactive MedChem Fragment Editor',
      fragmentBarSubtitle: 'Click common medicinal chemistry substituents or rings to modify the structure live and inspect ΔMW / ΔcLogP / ΔLogS',
      undoBtn: 'Undo',
      resetParentBtn: 'Reset Parent',
      appliedPrefix: 'Applied',
      deltaMw: 'ΔMW',
      deltaLogP: 'ΔcLogP',
      deltaLogS: 'ΔLogS',
    },
    chembl: {
      title: 'Live ChEMBL Experimental Bioactivity (IC50 / Ki) Lookup',
      subtitle: 'Query EBI ChEMBL REST API for published wet-lab IC50/Ki measurements to benchmark predictions and feed DMTA calibration',
      searchPlaceholder: 'Enter target gene (e.g., EGFR, BRAF, DPP4, GCK) or drug name...',
      searchBtn: 'Query ChEMBL',
      searchingBtn: 'Querying...',
      quickTargetBtn: 'Query Active Target',
      colCompound: 'ChEMBL Molecule / SMILES',
      colAssay: 'Type',
      colValue: 'Measured (nM)',
      colPchembl: 'pChEMBL',
      colYear: 'Year',
      colAction: 'Actions',
      importWetLabBtn: 'Feed Calibration',
      importedBadge: 'Calibrated',
      inspectBtn: 'Inspect 2D',
      emptyPrompt: 'Click "Query Active Target" or enter a gene/compound name to fetch real published ChEMBL IC50/Ki records.',
      noResults: 'No nanomolar ChEMBL bioactivity records matched. Try another gene symbol or INN drug name.',
      sourceNote: 'Live data retrieved from EBI ChEMBL public database for scientific benchmarking.',
      exportFullMatrixBtn: 'Export Full Multi-Axis Matrix CSV',
    },
    auditAnalytics: {
      trendTitle: '12-Hour Visit & Sign-In Trend (UTC)',
      trendSubtitle: 'Hourly access volume within your authorized privacy scope',
      deviceTitle: 'Device Distribution',
      timezoneTitle: 'Timezone / Region Breakdown',
      anomalyClearTitle: 'No Anomalous Traffic Detected',
      anomalyClearDesc: 'Access cadence and client signatures remain normal within the recent monitoring window.',
      anomalyAlertTitle: 'Security Audit Alerts',
      anomalyBurst: 'High-frequency traffic burst within 5 min',
      anomalyBot: 'Automated / CLI User-Agent traffic detected',
      anomalyMultiIp: 'Multiple distinct IPs observed on single account',
      dateFromLabel: 'From Date',
      dateToLabel: 'To Date',
      clearDatesBtn: 'Clear Dates',
      userDirectoryTitle: 'Registered Researcher Directory (Admin)',
      userDirectorySubtitle: 'Verified accounts stored in Cloud Firestore /users (bounded up to 50 profiles)',
      userDirColUser: 'Researcher / Email',
      userDirColRole: 'Role',
      userDirColIp: 'Last Login IP',
      userDirColLogins: 'Sign-Ins',
      userDirColLastSeen: 'Last Seen',
      userDirEmpty: 'No verified researcher profiles recorded in Cloud Firestore yet.',
    },
  },
};
