import type { Messages } from "./en";

export const fr: Messages = {
  layout: {
    defaultTitle: "Arclight Code",
    defaultDescription: "Arclight Code. Le poste de pilotage open source pour agents de codage.",
    socialImageAlt:
      "Arclight Code : le poste de pilotage open source pour agents de codage, avec Claude Code, Codex, OpenCode, Grok Build et Antigravity.",
    homeLabel: "Accueil Arclight Code",
    download: "Installation",
    language: "Langue",
    mitLicensed: "Licence MIT",
    forkAttribution: "Fork non officiel de T3 Code",
    upstreamPolicies: "Politiques du projet d’origine",
  },
  home: {
    title: "Arclight Code | Le poste de pilotage open source pour agents de codage",
    description: "Arclight Code. Le poste de pilotage open source pour agents de codage.",
    heroTitle: ["Le poste de pilotage", "open source", "pour agents de codage."],
    heroSub:
      "Orchestrez Claude Code, Codex, Antigravity, OpenCode, Grok Build depuis une seule interface. Utilisez votre propre abonnement. Forkez tout le projet.",
    getStarted: "Commencer",
    sourceLink: "Volez notre code (légalement)",
    screenshotAlt:
      "Arclight Code exécutant des sous-agents Claude, Codex, Muse et Gemini dans un même fil",
    harnessTitle: "Apportez votre abonnement",
    harnessBody:
      "Arclight Code ne revend pas de tokens. Branchez Claude Code, Codex, Antigravity, OpenCode ou Grok Build avec les identifiants que vous avez déjà. Nous les orchestrons, vous gardez votre abonnement.",
    googleSignIn: "Connexion Google",
    harnessPoints: [
      "Aucune clé revendue. Aucun quota imposé.",
      "Changez de modèle en cours de fil.",
      "De nouveaux agents chaque semaine.",
    ],
    gitVisualLabel:
      "Illustration du flux Git de Arclight Code : relire un diff, commiter et pousser les modifications, puis ouvrir une pull request.",
    prReady: "Prête",
    prCommits: "3 commits",
    viewDiff: "Voir le diff",
    openPullRequest: "Ouvrir la pull request",
    commitPush: "Commit et push",
    gitTitle: "Un bouton pour commiter, pousser et ouvrir une PR.",
    gitBody:
      "Chaque fil d'agent écrit dans sa propre branche. Quand c'est bon, un bouton ouvre la PR sur GitHub avec un titre, une description et un changelog générés. Plus besoin de jongler dans le terminal.",
    gitPoints: [
      "Titres et descriptions de PR générés automatiquement",
      "Revue du diff intégrée avant de pousser",
      "PR en brouillon, empilées ou amendées",
      "Fonctionne avec votre authentification GitHub actuelle",
    ],
    openTitle: "Si quelque chose ne vous plaît pas, forkez-le.",
    openPoints: [
      { lead: "Changez l'interface.", rest: "Personnalisez chaque écran à votre goût." },
      { lead: "Ajoutez un agent.", rest: "Branchez vos propres outils, modèles et workflows." },
      {
        lead: "Publiez votre propre version.",
        rest: "Hébergez-la vous-même ou distribuez-la sous votre nom.",
      },
    ],
    forkOnGithub: "Forker sur GitHub",
    browseSource: "Parcourir le code",
    ctaTitle: "Vos agents méritent mieux qu'un terminal.",
    ctaSub:
      "Arclight Code est gratuit, open source et rapide. Lancez-le depuis le code source, branchez l’outil auquel vous êtes déjà abonné et laissez vos agents se mettre au travail.",
  },
  download: {
    title: "Installer Arclight Code",
    description:
      "Exécutez Arclight Code depuis le code source ou téléchargez un programme d’installation pour ordinateur dès qu’il est disponible.",
    breadcrumb: "Installation",
    heading: "Installer Arclight Code",
    sourceHeading: "Exécuter depuis le code source",
    sourcePrerequisites:
      "Installez Git et {link} sur macOS, Linux ou Windows avec WSL, puis exécutez ces commandes dans un terminal.",
    sourcePairing:
      "Pour connecter votre navigateur, ouvrez le lien affiché sous « Pairing URL » dans le terminal.",
    releasesPage: "page des releases GitHub",
    downloadFor: "Télécharger pour {platform}",
    installersUnavailable: "Aucun programme d’installation n’est disponible pour le moment.",
  },
};
