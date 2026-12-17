import type { Messages } from "./en";

export const zh: Messages = {
  layout: {
    defaultTitle: "Arclight Code",
    defaultDescription: "Arclight Code：面向编程智能体的开源控制中心。",
    socialImageAlt:
      "Arclight Code：面向编程智能体的开源控制中心，支持 Claude Code、Codex、OpenCode、Grok Build 和 Antigravity。",
    homeLabel: "Arclight Code 首页",
    download: "安装",
    language: "语言",
    mitLicensed: "MIT 许可证",
    forkAttribution: "基于 T3 Code 的非官方分支",
    upstreamPolicies: "上游项目政策",
  },
  home: {
    title: "Arclight Code | 面向编程智能体的开源控制中心",
    description: "Arclight Code：面向编程智能体的开源控制中心。",
    heroTitle: ["开源的", "编程智能体", "控制中心。"],
    heroSub:
      "在同一个界面里调度 Claude Code、Codex、Antigravity、OpenCode、Grok Build。用你自己的订阅。整个项目都可以 fork。",
    getStarted: "开始使用",
    sourceLink: "来偷我们的代码（合法地）",
    screenshotAlt: "Arclight Code 在同一个线程中运行 Claude、Codex、Muse 和 Gemini 子智能体",
    harnessTitle: "自带订阅",
    harnessBody:
      "Arclight Code 不转售 token。用你现有的凭据接入 Claude Code、Codex、Antigravity、OpenCode、Grok Build。我们负责调度，你的套餐还是你的。",
    googleSignIn: "Google 登录",
    harnessPoints: [
      "不转售密钥，不设额度上限。",
      "线程进行中也能切换模型。",
      "每周都有新的智能体接入。",
    ],
    gitVisualLabel: "Arclight Code Git 工作流示意图：审查 diff、提交并推送更改、创建 PR。",
    prReady: "就绪",
    prCommits: "3 个提交",
    viewDiff: "查看 diff",
    openPullRequest: "创建 PR",
    commitPush: "提交并推送",
    gitTitle: "一键提交、推送并创建 PR。",
    gitBody:
      "每个智能体线程都写入自己的分支。满意之后，一键在 GitHub 上创建 PR，标题、描述和更新日志都会自动生成。不用在终端里来回折腾。",
    gitPoints: [
      "自动生成 PR 标题和描述",
      "推送前就地审查 diff",
      "草稿 PR、堆叠 PR、修改 PR",
      "沿用你现有的 GitHub 授权",
    ],
    openTitle: "哪里不喜欢，就 fork 它。",
    openPoints: [
      { lead: "改 UI。", rest: "按你的喜好重新设计每个界面。" },
      { lead: "加智能体。", rest: "接入你自己的工具、模型和工作流。" },
      { lead: "发布你自己的版本。", rest: "自行托管，或以你自己的名义分发。" },
    ],
    forkOnGithub: "在 GitHub 上 fork",
    browseSource: "浏览源码",
    ctaTitle: "终端配不上你的智能体。",
    ctaSub: "Arclight Code 免费、开源、速度快。从源码运行后，接入你已订阅的智能体即可开始工作。",
  },
  download: {
    title: "安装 Arclight Code",
    description: "从源码运行 Arclight Code。桌面安装包发布后也可在此下载。",
    breadcrumb: "安装",
    heading: "安装 Arclight Code",
    sourceHeading: "从源码运行",
    sourcePrerequisites:
      "在 macOS、Linux 或 Windows（使用 WSL）上安装 Git 和 {link}，然后在终端运行以下命令。",
    sourcePairing: "在浏览器中打开终端输出的 Pairing URL，即可连接 Arclight Code。",
    releasesPage: "GitHub 发布页面",
    downloadFor: "下载 {platform} 安装包",
    installersUnavailable: "暂时没有可下载的安装包。",
  },
};
