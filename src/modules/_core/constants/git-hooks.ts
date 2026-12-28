const DIRECTORY = ".vite-hooks"

export const GIT_HOOKS = {
  BRANCH_FORMAT: "<type>/<issue>-<short-name>",
  COMMIT_EMOJIS: {
    build: "🛠️",
    chore: "♻️",
    ci: "⚙️",
    docs: "📚",
    feat: "✨",
    fix: "🐛",
    perf: "🚀",
    refactor: "📦",
    revert: "🗑️",
    style: "💎",
    test: "🚨",
  },
  DIRECTORY,
  DISPATCHER_DIRECTORY: `${DIRECTORY}/_`,
  GIT_COMMENT: "#",
  ISSUE_LINKS_DOCS: "https://saasyland.com/docs/conventions/git-workflow#issue-links",
} as const
