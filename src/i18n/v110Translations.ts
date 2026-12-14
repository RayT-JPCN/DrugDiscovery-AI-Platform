import type { Locale } from './types';

export interface V110Copy {
  nav: {
    loginAndLogs: string;
    accountCenter: string;
    adminBadge: string;
    guestBadge: string;
  };
  header: {
    title: string;
    subtitle: string;
    subtabLogin: string;
    subtabLogs: string;
  };
  login: {
    brandTagline: string;
    brandDesc: string;
    detectedEnvTitle: string;
    ipLabel: string;
    browserOsLabel: string;
    serverTimeLabel: string;
    sessionIdLabel: string;
    securityNoteTitle: string;
    securityNoteBody: string;
    portalTitle: string;
    portalSubtitle: string;
    googleButton: string;
    googleSigningIn: string;
    orGuestDivider: string;
    guestLabelField: string;
    guestLabelPlaceholder: string;
    guestContinueButton: string;
    guestSavedToast: string;
    signedInTitle: string;
    verifiedEmailBadge: string;
    roleAdmin: string;
    roleResearcher: string;
    uidLabel: string;
    lastLoginIpLabel: string;
    loginCountLabel: string;
    cloudSyncActive: string;
    goToWorkspaceBtn: string;
    viewMyLogsBtn: string;
    signOutBtn: string;
    benefitsTitle: string;
    benefit1: string;
    benefit2: string;
    benefit3: string;
  };
  audit: {
    kpiCurrentIp: string;
    kpiTotalEvents: string;
    kpiUniqueIps: string;
    kpiAuthUsers: string;
    kpiSiteTotalHint: string;
    scopeAdminTitle: string;
    scopeAdminDesc: string;
    scopeUserTitle: string;
    scopeUserDesc: string;
    scopeSessionTitle: string;
    scopeSessionDesc: string;
    searchPlaceholder: string;
    filterAll: string;
    eventPageVisit: string;
    eventLogin: string;
    eventLogout: string;
    eventTabSwitch: string;
    refreshBtn: string;
    exportCsvBtn: string;
    colTime: string;
    colUser: string;
    colIp: string;
    colEvent: string;
    colTab: string;
    colEnv: string;
    colSource: string;
    sourceCloud: string;
    sourceServer: string;
    emptyTitle: string;
    emptyDesc: string;
    loadingText: string;
    signInPromptBtn: string;
    cloudSyncStatus: string;
    cloudSyncLocalOnly: string;
  };
}

export const V110_COPY: Record<Locale, V110Copy> = {
  zh: {
    nav: {
      loginAndLogs: '登录 / 访问日志',
      accountCenter: '账号与访问审计',
      adminBadge: '管理员',
      guestBadge: '访客',
    },
    header: {
      title: '账号登录中心与网站访问 IP 审计',
      subtitle: 'Google 实名认证登录、研究者云端档案同步与实时服务端访问者 IP / 时间 / 设备审计台',
      subtabLogin: '登录与账号中心',
      subtabLogs: '访问记录与 IP 审计',
    },
    login: {
      brandTagline: '旺财工作室 · 计算药学云端门户',
      brandDesc:
        '登录您的 Google 科研账号，即可解锁 Cloud Firestore 跨设备研究归档、个人访问审计记录与多轮 Scientific Agent 对话持久化。',
      detectedEnvTitle: '当前会话服务端实时探测',
      ipLabel: '访问者 IP 地址',
      browserOsLabel: '浏览器与操作系统',
      serverTimeLabel: '服务端权威时间',
      sessionIdLabel: '会话追踪编号',
      securityNoteTitle: '隐私隔离与安全审计声明',
      securityNoteBody:
        '访问 IP 与时间戳均由服务端权威记录；普通访客与研究者仅可查看自身会话或账号记录，全站汇总审计仅对已验证邮箱的平台管理员开放。',
      portalTitle: '登录 DrugDiscovery AI 工作台',
      portalSubtitle: '使用已验证的 Google 账号一键安全登录，或设置访客标识继续体验计算药学工具。',
      googleButton: '使用 Google 账号安全登录',
      googleSigningIn: '正在连接 Google 身份认证...',
      orGuestDivider: '或以访客模式继续',
      guestLabelField: '访客显示称呼（可选，用于标注本次访问日志）',
      guestLabelPlaceholder: '例如：张博士 / 药物化学访客',
      guestContinueButton: '保存访客称呼并进入工作台',
      guestSavedToast: '已更新当前会话访客称呼并记录访问事件',
      signedInTitle: '已登录研究者档案',
      verifiedEmailBadge: '邮箱已验证',
      roleAdmin: '平台管理员（全站审计权限）',
      roleResearcher: '认证研究员',
      uidLabel: '用户 UID',
      lastLoginIpLabel: '最近登录 IP',
      loginCountLabel: '累计登录次数',
      cloudSyncActive: 'Cloud Firestore 实时同步已启用',
      goToWorkspaceBtn: '返回研发工作台',
      viewMyLogsBtn: '查看访问与 IP 日志',
      signOutBtn: '安全退出登录',
      benefitsTitle: '登录后可获得的能力',
      benefit1: '自动在 Cloud Firestore 归档研究记录、湿实验校准数据与 Agent 对话',
      benefit2: '永久保存账号登录历史、登录 IP 与跨设备安全访问审计轨迹',
      benefit3: '管理员邮箱登录后可审计全站访客 IP、访问时间与 CSV 合规导出',
    },
    audit: {
      kpiCurrentIp: '当前检测 IP 与终端',
      kpiTotalEvents: '当前可见访问事件',
      kpiUniqueIps: '独立访问 IP / 会话',
      kpiAuthUsers: '已登录用户 / 登录次',
      kpiSiteTotalHint: '全站实时汇总',
      scopeAdminTitle: '管理员全站审计视图',
      scopeAdminDesc: '您已通过管理员邮箱验证，可查看所有访客与登录用户的服务端实时及云端持久化访问记录。',
      scopeUserTitle: '个人云端访问审计视图',
      scopeUserDesc: '严格执行隐私隔离：您当前仅可查看与自己账号或当前会话关联的 IP 与访问时间记录。',
      scopeSessionTitle: '当前访客会话视图',
      scopeSessionDesc: '未登录访客仅可查看本次浏览器会话的访问日志与全站匿名计数，无法查看他人 IP 或邮箱。',
      searchPlaceholder: '按用户名、邮箱、IP、模块或浏览器搜索...',
      filterAll: '全部事件',
      eventPageVisit: '页面访问',
      eventLogin: '账号登录',
      eventLogout: '退出登录',
      eventTabSwitch: '模块切换',
      refreshBtn: '刷新日志',
      exportCsvBtn: '导出 CSV',
      colTime: '访问时间（本地 / UTC）',
      colUser: '访问用户 / 标识',
      colIp: '真实 IP 地址',
      colEvent: '事件类型',
      colTab: '访问模块',
      colEnv: '终端环境',
      colSource: '记录来源',
      sourceCloud: 'Cloud Firestore',
      sourceServer: '服务端实时',
      emptyTitle: '暂无符合筛选条件的访问记录',
      emptyDesc: '切换功能模块、登录账号或清空搜索条件后即可查看最新访问审计记录。',
      loadingText: '正在拉取访问日志...',
      signInPromptBtn: '登录以开启云端持久化',
      cloudSyncStatus: '已合并 Cloud Firestore 云端审计记录',
      cloudSyncLocalOnly: '仅显示服务端内存实时记录（登录后自动同步至云端）',
    },
  },
  ja: {
    nav: {
      loginAndLogs: 'ログイン / アクセスログ',
      accountCenter: 'アカウント・監査',
      adminBadge: '管理者',
      guestBadge: 'ゲスト',
    },
    header: {
      title: 'ログインポータル & サイト訪問 IP 監査',
      subtitle: 'Google 認証ログイン、クラウド研究者プロフィール同期、およびリアルタイム訪問者 IP・時刻・端末監査ダッシュボード',
      subtabLogin: 'ログイン・アカウント',
      subtabLogs: 'アクセス履歴・IP 監査',
    },
    login: {
      brandTagline: 'Wangcai Studio · 計算創薬クラウドポータル',
      brandDesc:
        'Google 研究アカウントでログインすると、Cloud Firestore での研究履歴保存、個人アクセス監査ログ、Scientific Agent 対話履歴の永続化が利用できます。',
      detectedEnvTitle: 'サーバー側リアルタイム接続情報',
      ipLabel: '検出 IP アドレス',
      browserOsLabel: 'ブラウザ / OS',
      serverTimeLabel: 'サーバー基準時刻',
      sessionIdLabel: 'セッション ID',
      securityNoteTitle: 'プライバシー分離とセキュリティ方針',
      securityNoteBody:
        'IP アドレスとタイムスタンプはサーバー側で記録されます。一般ユーザー・ゲストは自身の記録のみ閲覧可能で、全件監査は認証済み管理者のみに限定されています。',
      portalTitle: 'DrugDiscovery AI ワークスペースにログイン',
      portalSubtitle: '認証済み Google アカウントでログインするか、ゲスト名を設定して続行してください。',
      googleButton: 'Google アカウントでログイン',
      googleSigningIn: 'Google 認証へ接続中...',
      orGuestDivider: 'またはゲストとして続行',
      guestLabelField: 'ゲスト表示名（任意・アクセスログ識別用）',
      guestLabelPlaceholder: '例：佐藤研究員 / 創薬化学ゲスト',
      guestContinueButton: 'ゲスト名を保存してワークスペースへ',
      guestSavedToast: 'ゲスト表示名を更新しアクセスイベントを記録しました',
      signedInTitle: '認証済み研究者プロフィール',
      verifiedEmailBadge: 'メール認証済',
      roleAdmin: 'プラットフォーム管理者（全件監査権限）',
      roleResearcher: '認証研究者',
      uidLabel: 'ユーザー UID',
      lastLoginIpLabel: '最終ログイン IP',
      loginCountLabel: '累計ログイン回数',
      cloudSyncActive: 'Cloud Firestore 同期有効',
      goToWorkspaceBtn: 'ワークスペースへ戻る',
      viewMyLogsBtn: 'アクセス・IP ログを見る',
      signOutBtn: 'ログアウト',
      benefitsTitle: 'ログインで利用できる機能',
      benefit1: '研究ラン・ウェット実験校正・Agent 対話を Cloud Firestore に自動保存',
      benefit2: 'ログイン履歴・IP アドレス・端末アクセス監査証跡をクラウド永続化',
      benefit3: '管理者アカウントでは全訪問者の IP・時刻監査と CSV エクスポートが可能',
    },
    audit: {
      kpiCurrentIp: '現在の検出 IP / 端末',
      kpiTotalEvents: '表示中のアクセス記録',
      kpiUniqueIps: 'ユニーク IP / セッション',
      kpiAuthUsers: '認証ユーザー / ログイン数',
      kpiSiteTotalHint: 'サイト全体累計',
      scopeAdminTitle: '管理者・全サイト監査スコープ',
      scopeAdminDesc: '管理者メール認証により、全訪問者・ログインユーザーのリアルタイムおよびクラウド永続化ログを閲覧できます。',
      scopeUserTitle: '個人クラウド監査スコープ',
      scopeUserDesc: '厳格なプライバシー分離により、ご自身のアカウントおよび現セッションの記録のみ表示されます。',
      scopeSessionTitle: '現在のゲストセッション範囲',
      scopeSessionDesc: '未ログイン時は現ブラウザセッションの履歴と匿名集計のみ表示され、他者の IP やメールは一切公開されません。',
      searchPlaceholder: 'ユーザー名・メール・IP・タブ・ブラウザで検索...',
      filterAll: '全イベント',
      eventPageVisit: 'ページ訪問',
      eventLogin: 'ログイン',
      eventLogout: 'ログアウト',
      eventTabSwitch: 'タブ切替',
      refreshBtn: '更新',
      exportCsvBtn: 'CSV 出力',
      colTime: 'アクセス時刻',
      colUser: 'ユーザー / 識別子',
      colIp: 'IP アドレス',
      colEvent: 'イベント',
      colTab: '閲覧タブ',
      colEnv: '環境',
      colSource: 'データ元',
      sourceCloud: 'Cloud Firestore',
      sourceServer: 'サーバーリアルタイム',
      emptyTitle: '条件に一致するアクセス履歴がありません',
      emptyDesc: 'タブ移動やログインを行うか、検索フィルタを解除してください。',
      loadingText: 'アクセスログを取得中...',
      signInPromptBtn: 'ログインしてクラウド保存を有効化',
      cloudSyncStatus: 'Cloud Firestore 監査ログと統合済み',
      cloudSyncLocalOnly: 'サーバーリアルタイムログのみ表示中（ログインでクラウド保存）',
    },
  },
  en: {
    nav: {
      loginAndLogs: 'Sign In / Access Logs',
      accountCenter: 'Account & Audit',
      adminBadge: 'Admin',
      guestBadge: 'Guest',
    },
    header: {
      title: 'Sign-In Portal & Website Visitor IP Audit',
      subtitle: 'Verified Google Sign-In, Cloud Researcher Profile Sync, and Real-Time Server Visitor IP / Timestamp / Device Audit Console',
      subtabLogin: 'Sign In & Account',
      subtabLogs: 'Visitor & IP Audit Logs',
    },
    login: {
      brandTagline: 'Wangcai Studio · Computational Drug Discovery Portal',
      brandDesc:
        'Sign in with your verified Google account to unlock Cloud Firestore research archives, personal access audit trails, and persistent Scientific Agent sessions.',
      detectedEnvTitle: 'Live Server-Detected Connection Context',
      ipLabel: 'Detected Client IP',
      browserOsLabel: 'Browser & OS',
      serverTimeLabel: 'Server Authoritative Time',
      sessionIdLabel: 'Session Trace ID',
      securityNoteTitle: 'Privacy Isolation & Security Policy',
      securityNoteBody:
        'Visitor IPs and timestamps are recorded server-side. Guests and researchers can only view their own session or account logs; global site logs are strictly restricted to verified platform admins.',
      portalTitle: 'Sign In to DrugDiscovery AI',
      portalSubtitle: 'Authenticate in one click with Google, or set a guest label to continue into the workbench.',
      googleButton: 'Continue with Google',
      googleSigningIn: 'Connecting to Google Sign-In...',
      orGuestDivider: 'Or continue as guest',
      guestLabelField: 'Optional Guest Display Label (for this session audit log)',
      guestLabelPlaceholder: 'e.g., Dr. Chen / MedChem Visitor',
      guestContinueButton: 'Save Guest Label & Enter Workbench',
      guestSavedToast: 'Guest label saved and access event logged',
      signedInTitle: 'Verified Researcher Account',
      verifiedEmailBadge: 'Email Verified',
      roleAdmin: 'Platform Admin (Global Audit Scope)',
      roleResearcher: 'Verified Researcher',
      uidLabel: 'Account UID',
      lastLoginIpLabel: 'Last Login IP',
      loginCountLabel: 'Total Sign-Ins',
      cloudSyncActive: 'Cloud Firestore Sync Active',
      goToWorkspaceBtn: 'Return to Workbench',
      viewMyLogsBtn: 'View Visitor & IP Logs',
      signOutBtn: 'Sign Out',
      benefitsTitle: 'Included with Sign-In',
      benefit1: 'Automatic Cloud Firestore archive for research runs, wet-lab assays, and agent chats',
      benefit2: 'Persistent sign-in history, detected login IPs, and cross-device audit trail',
      benefit3: 'Verified admin accounts can audit global visitor IPs, timestamps, and export CSV',
    },
    audit: {
      kpiCurrentIp: 'Current IP & Device',
      kpiTotalEvents: 'Visible Access Events',
      kpiUniqueIps: 'Unique IPs / Sessions',
      kpiAuthUsers: 'Signed-In Users / Logins',
      kpiSiteTotalHint: 'Live Site Total',
      scopeAdminTitle: 'Admin Global Audit Scope',
      scopeAdminDesc: 'Verified admin privileges active: viewing live server and Cloud Firestore logs across all visitors and signed-in accounts.',
      scopeUserTitle: 'Personal Cloud Audit Scope',
      scopeUserDesc: 'Strict privacy isolation: showing only access events linked to your verified account or current session.',
      scopeSessionTitle: 'Current Guest Session Scope',
      scopeSessionDesc: 'Unauthenticated visitors only see their own session events plus anonymous aggregate site counts—never other users’ IPs or emails.',
      searchPlaceholder: 'Filter by user, email, IP, tab, or browser...',
      filterAll: 'All Events',
      eventPageVisit: 'Page Visit',
      eventLogin: 'Sign In',
      eventLogout: 'Sign Out',
      eventTabSwitch: 'Tab Switch',
      refreshBtn: 'Refresh',
      exportCsvBtn: 'Export CSV',
      colTime: 'Timestamp (Local / UTC)',
      colUser: 'User / Identity',
      colIp: 'Client IP',
      colEvent: 'Event',
      colTab: 'Visited Tab',
      colEnv: 'Client Environment',
      colSource: 'Source',
      sourceCloud: 'Cloud Firestore',
      sourceServer: 'Live Server',
      emptyTitle: 'No matching access events yet',
      emptyDesc: 'Switch tabs, sign in, or clear filters to inspect recorded visit and IP events.',
      loadingText: 'Loading access audit logs...',
      signInPromptBtn: 'Sign In for Cloud Persistence',
      cloudSyncStatus: 'Merged with Cloud Firestore audit records',
      cloudSyncLocalOnly: 'Showing live server logs (sign in to persist to Cloud Firestore)',
    },
  },
};
