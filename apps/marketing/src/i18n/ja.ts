import type { Messages } from "./en";

export const ja: Messages = {
  layout: {
    defaultTitle: "Arclight Code",
    defaultDescription: "Arclight Code。オープンソースのコーディングエージェント制御プレーン。",
    socialImageAlt:
      "Arclight Code：オープンソースのコーディングエージェント制御プレーン。Claude Code、Codex、OpenCode、Grok Build、Antigravity に対応。",
    homeLabel: "Arclight Code ホーム",
    download: "インストール",
    language: "言語",
    mitLicensed: "MIT ライセンス",
    forkAttribution: "T3 Code の非公式フォーク",
    upstreamPolicies: "上流プロジェクトのポリシー",
  },
  home: {
    title: "Arclight Code | オープンソースのコーディングエージェント制御プレーン",
    description: "Arclight Code。オープンソースのコーディングエージェント制御プレーン。",
    heroTitle: ["オープンソースの", "コーディングエージェント", "制御プレーン。"],
    heroSub:
      "Claude Code、Codex、Antigravity、OpenCode、Grok Build をひとつの画面からオーケストレーション。サブスクリプションは手持ちのものをそのまま。まるごとフォークも自由です。",
    getStarted: "使い始める",
    sourceLink: "コードを盗もう（合法的に）",
    screenshotAlt:
      "ひとつのスレッドで Claude、Codex、Muse、Gemini のサブエージェントを動かす Arclight Code",
    harnessTitle: "サブスクは持ち込みで",
    harnessBody:
      "Arclight Code はトークンの上乗せ販売を行いません。すでにお持ちの認証情報で、Claude Code、Codex、Antigravity、OpenCode、Grok Build をつなぐだけ。Arclight Code は制御プレーンのみを提供。プランは今のままで。",
    googleSignIn: "Google でサインイン",
    harnessPoints: [
      "キーの再販なし。使用量の上限なし。",
      "スレッドの途中でモデルを切り替え。",
      "対応エージェントは毎週追加。",
    ],
    gitVisualLabel:
      "Arclight Code の Git ワークフローの図：diff を確認し、変更をコミットしてプッシュし、プルリクエストを作成する。",
    prReady: "準備完了",
    prCommits: "3 コミット",
    viewDiff: "diff を表示",
    openPullRequest: "プルリクエストを作成",
    commitPush: "コミット＆プッシュ",
    gitTitle: "ボタンひとつでコミット、プッシュ、PR 作成。",
    gitBody:
      "エージェントのスレッドはそれぞれ専用のブランチに書き込みます。仕上がったら、ボタンひとつで GitHub に PR を作成。タイトル、本文、変更履歴も自動で生成されます。ターミナルでの面倒な操作は不要です。",
    gitPoints: [
      "PR のタイトルと本文を自動生成",
      "プッシュ前にインラインで diff をレビュー",
      "ドラフト PR、スタック PR、PR の修正",
      "既存の GitHub 認証をそのまま利用",
    ],
    openTitle: "気に入らなければ、フォークすればいい。",
    openPoints: [
      { lead: "UI を変える。", rest: "あらゆる画面を好みのスタイルに。" },
      { lead: "エージェントを追加する。", rest: "独自のツール、モデル、フローを組み込めます。" },
      {
        lead: "自分のビルドを出す。",
        rest: "セルフホストも、自分のアプリとして配布するのも自由です。",
      },
    ],
    forkOnGithub: "GitHub でフォーク",
    browseSource: "ソースを見る",
    ctaTitle: "あなたのエージェントに、ターミナルよりふさわしい場所を。",
    ctaSub:
      "Arclight Code は無料、オープンソースで、高速です。ソースコードから起動して、お使いのハーネスをつなげば、すぐに仕事に取り掛かれます。",
  },
  download: {
    title: "Arclight Code をインストール",
    description:
      "Arclight Code をソースコードから実行できます。デスクトップ版のインストーラーは公開後にダウンロードできます。",
    breadcrumb: "インストール",
    heading: "Arclight Code をインストール",
    sourceHeading: "ソースコードから実行",
    sourcePrerequisites:
      "macOS、Linux、または Windows の WSL 環境で Git と {link} をインストールし、ターミナルで以下のコマンドを実行してください。",
    sourcePairing:
      "ブラウザーを接続するには、ターミナルに「Pairing URL」として表示されたリンクを開いてください。",
    releasesPage: "GitHub のリリースページ",
    downloadFor: "{platform} 版をダウンロード",
    installersUnavailable: "現在ダウンロードできるインストーラーはありません。",
  },
};
