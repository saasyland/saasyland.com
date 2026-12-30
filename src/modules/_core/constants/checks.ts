import { FUMADOCS } from "~/src/integrations/fumadocs/fumadocs.constants"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { AGENT_FILES } from "~/src/modules/_core/constants/agent-files"

import { ROUTES } from "~/src/routes"

const LINK_WORDS = 6

export const CHECKS = {
  COMMENTS: {
    DIRECTIVE_MESSAGE:
      "Remove this directive comment, which switches a check off, and fix the cause the rule, the compiler or the coverage report shows instead.",
    LINK_WORDS,
    MESSAGE: `Remove this comment, or make it one line that links to where the reason lives, an https:// URL or a /docs/ path after at most ${LINK_WORDS} words. Say the rest in a name, a named constant or a smaller function, and put the reasoning in the commit message, the pull request or the docs.`,
    SOURCE_PATTERNS: ["*.cjs", "*.css", "*.cts", "*.js", "*.jsx", "*.mjs", "*.mts", "*.ts", "*.tsx", "*.yaml", "*.yml"],
    YAML_MESSAGE:
      "Remove this comment. A workflow takes one comment only, the version tag of an action pinned to a commit, as in uses: owner/repo@<40-character SHA> # v4.",
  },
  LINKS_ONLY_PREFIXES: [`${FUMADOCS.BLOG.DIRECTORY}/`, `${FUMADOCS.CONTENT.DIRECTORY}${ROUTES.DOCS.CLI}/`],
  MIGRATIONS: {
    LAST_UNCHECKED: "20261219153000_fancy_felicia_hardy.sql",
    RULE: "A migration works with the code before it and the code after it, because the deploy applies it while the old Worker still runs. Add first, and drop or rename in a later release: content/docs/guides/database-migrations.en-US.mdx#older-code",
  },
  PASSED: {
    AGENT_FILES: `✅ ${AGENT_FILES.AGENTS.FILE} stays within its word budget, names only skills it has, lists every path under human review, and ${AGENT_FILES.CLAUDE.FILE} imports it.`,
    CONTENT: `✅ Content files, navigation, code examples, inline code, components, links and tables match across ${I18N.SUPPORTED_LOCALES.length} locales, the docs quote the code's own values, no blog post runs code, no title or metaTitle breaks a product name, and every exact version in the docs, blog and changelog follows its package.`,
    DOCS_ANCHORS: "✅ Every link to a docs page with an anchor names a heading of that page in its locale.",
    DOCS_REFERENCES: "✅ Docs pages, blog posts and Markdown files name only paths, scripts and constants that the repository has.",
    MESSAGE_FORMATS:
      "✅ Every translated message parses, preserves its ICU arguments, rich-text tags, paths and commands, puts a no-break space wherever its locale needs one, wherever a number, a separator or a dash must not start or end a line apart from its word and inside every product name, puts no space before a percent sign where its locale writes none, and joins no number to its word, and no abbreviation to another, with an ordinary hyphen.",
    OWN_SKILLS: `✅ Every skill in ${AGENT_FILES.AGENTS.SKILLS} keeps its shape, its references, its link, its docs pages and its entry in ${AGENT_FILES.AGENTS.FILE}.`,
  },
  PATH_CONTEXT: { IMPORT: "import", LINK: "link", TEXT: "text" },
  REFERENCE_KIND: { CONSTANT: "constant", PATH: "path", SCRIPT: "script" },
  SKILL_DOCS_DIRECTORY: `${FUMADOCS.CONTENT.DIRECTORY}${AGENT_FILES.SKILL.DOCS_PATH}`,
} as const
