// Source strings. Every other locale must provide the same shape (see `Messages`).
// `{name}` placeholders are filled at render time and must survive translation.
export const en = {
  layout: {
    defaultTitle: "Arclight Code",
    defaultDescription: "Arclight Code. The open-source control plane for coding agents.",
    socialImageAlt:
      "Arclight Code: the open-source control plane for coding agents, with Claude Code, Codex, OpenCode, Grok Build and Antigravity.",
    homeLabel: "Arclight Code home",
    download: "Installation",
    language: "Language",
    mitLicensed: "MIT licensed",
    forkAttribution: "Unofficial fork of T3 Code",
    upstreamPolicies: "Upstream policies",
  },
  home: {
    title: "Arclight Code | The open-source control plane for coding agents",
    description: "Arclight Code. The open-source control plane for coding agents.",
    heroTitle: ["The open-source", "control plane", "for coding agents."],
    heroSub:
      "Orchestrate Claude Code, Codex, Antigravity, OpenCode, and Grok Build from one surface. Bring your own subscription. Fork the whole thing.",
    getStarted: "Get started",
    sourceLink: "Steal our code (legally)",
    screenshotAlt: "Arclight Code running Claude, Codex, Muse, and Gemini subagents in one thread",
    harnessTitle: "Bring your own sub",
    harnessBody:
      "Arclight Code doesn't resell tokens. Plug in Claude Code, Codex, Antigravity, OpenCode, or Grok Build with the credentials you already have. We orchestrate them, you keep your plan.",
    googleSignIn: "Google sign-in",
    harnessPoints: [
      "No keys resold. No quota caps.",
      "Switch models mid-thread.",
      "More harnesses shipping weekly.",
    ],
    gitVisualLabel:
      "Illustration of the Arclight Code Git workflow: review a diff, commit and push changes, and open a pull request.",
    prReady: "Ready",
    prCommits: "3 commits",
    viewDiff: "View diff",
    openPullRequest: "Open pull request",
    commitPush: "Commit & push",
    gitTitle: "One button to commit, push, and make a PR.",
    gitBody:
      "Every agent thread writes to its own branch. When it's good, one button opens the PR on GitHub with a generated title, body and changelog. No terminal dance required.",
    gitPoints: [
      "Auto-generated PR titles & bodies",
      "Inline diff review before you push",
      "Draft PRs, stack PRs, amend PRs",
      "Works with your existing GitHub auth",
    ],
    openTitle: "If you don't like something, fork it.",
    openPoints: [
      { lead: "Change the UI.", rest: "Restyle every surface to match your taste." },
      { lead: "Add an agent.", rest: "Wire in your own tools, models, and flows." },
      { lead: "Ship your own build.", rest: "Self-host it or distribute it as your own." },
    ],
    forkOnGithub: "Fork on GitHub",
    browseSource: "Browse source",
    ctaTitle: "Your agents deserve better than a terminal.",
    ctaSub:
      "Arclight Code is free, open source and fast. Run it from source, plug in the harness you already pay for, and let your agents get to work.",
  },
  download: {
    title: "Install Arclight Code",
    description:
      "Run Arclight Code from source or download a desktop installer when one is available.",
    breadcrumb: "Installation",
    heading: "Install Arclight Code",
    sourceHeading: "Run from source",
    sourcePrerequisites:
      "Install Git and {link} on macOS, Linux, or Windows with WSL, then run these commands in a terminal.",
    sourcePairing: "Open the Pairing URL printed in the terminal to connect your browser.",
    releasesPage: "GitHub releases page",
    downloadFor: "Download for {platform}",
    installersUnavailable: "Installers are currently unavailable.",
  },
};

type Widen<T> = T extends string
  ? string
  : T extends ReadonlyArray<infer Item>
    ? ReadonlyArray<Widen<Item>>
    : { readonly [Key in keyof T]: Widen<T[Key]> };

export type Messages = Widen<typeof en>;
