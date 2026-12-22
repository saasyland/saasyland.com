import { spawnSync } from "node:child_process"
import { mkdirSync, readFileSync, symlinkSync } from "node:fs"
import { dirname, join } from "node:path"
import process from "node:process"
import { describe, expect, it, vi } from "vite-plus/test"
import * as zod from "zod"

import {
  LINKS_ONLY_PREFIXES,
  PASSED,
  PATH_CONTEXT,
  REFERENCE_KIND,
  type Repository,
  checkDocsReferences,
  docsReferenceProblems,
  gitIgnored,
  ignoreProbes,
  ignoredPaths,
  isCodeFile,
  isMissing,
  isProseFile,
  ownPackageDeclarations,
  packageScripts,
  proseFiles,
  referenceProblems,
  referencesOf,
  repositoryOf,
  topFoldersOf,
  wordsOf,
} from "~/src/platform/checks/check-docs-references"
import { codeBlocksOf, reportedStatus, trackedFiles } from "~/src/platform/docs-checks"
import { FAILURE_EXIT_CODE, SYSTEM_EXECUTABLE, systemExecutable } from "~/src/platform/executables"
import { createTrackedDirectory } from "~/src/platform/testing/lib/content-directory"
import { captureProgramOutput } from "~/src/platform/testing/lib/program-output"

import { APP_GITHUB_OWNER, APP_GITHUB_URL } from "~/src/presentation/branding"

const ROOT = process.cwd()
const SCRIPT = "src/platform/checks/check-docs-references.ts"
const PAGE = "content/docs/guides/probe.en-US.mdx"
const [BLOG_PREFIX = ""] = LINKS_ONLY_PREFIXES
const POST = `${BLOG_PREFIX}probe.en-US.mdx`
const NESTED_README = "remotion/README.md"
const FENCE = "```"

const REPOSITORY: Repository = repositoryOf({
  files: [
    ".github/workflows/ci.yml",
    ".gitignore",
    "content/docs/guides/add-a-module.en-US.mdx",
    "e2e/specs/smoke.spec.ts",
    "messages/en-US/pages.landing.json",
    "package.json",
    "remotion/src/theme.ts",
    "src/platform/checks/check-content.ts",
    "src/integrations/use-intl/i18n.config.ts",
    "src/lib/seo.ts",
    "src/presentation/components/custom/admin/admin-users-pending.tsx",
    "src/routes/admin.analytics.tsx",
  ],
  ignored: new Set([".vite-hooks/_", "src/lib/build-output.ts"]),
  scripts: ["check", "check:content", "deploy:preview"],
  words: new Set(["PAGE_HTML_MAX_KILOBYTES", "HTTP_STATUS"]),
})

const problemsOf = ({ file = PAGE, source }: { readonly file?: string; readonly source: string }): string[] =>
  referenceProblems({ prose: { file, source }, repository: REPOSITORY })

const namesOf = ({ file = PAGE, source }: { readonly file?: string; readonly source: string }): string[] =>
  referencesOf({ file, source }).map(({ kind, name }) => `${kind} ${name}`)

const { scripts } = zod.object({ scripts: zod.record(zod.string(), zod.string()) }).parse(JSON.parse(readFileSync("package.json", "utf8")))

describe("referencesOf", () => {
  it("reads the paths, scripts and constants of inline code, with each one's line", () => {
    expect(
      referencesOf({ file: PAGE, source: "Intro\n\nSee `src/lib/seo.ts`, `bun run check` and `PAGE_HTML_MAX_KILOBYTES`." }),
    ).toStrictEqual([
      { context: PATH_CONTEXT.TEXT, kind: REFERENCE_KIND.PATH, line: 3, name: "src/lib/seo.ts" },
      { context: PATH_CONTEXT.TEXT, kind: REFERENCE_KIND.SCRIPT, line: 3, name: "check" },
      { context: PATH_CONTEXT.TEXT, kind: REFERENCE_KIND.CONSTANT, line: 3, name: "PAGE_HTML_MAX_KILOBYTES" },
    ])
  })

  it("reads a constant by its name, through a member or a call, and leaves out a file named in capitals", () => {
    expect(namesOf({ source: "`HTTP_STATUS.NOT_FOUND` `MAX_SIZE()` `GRAPH_REPORT.md` `I18N`" })).toStrictEqual([
      "constant HTTP_STATUS",
      "constant MAX_SIZE",
    ])
  })

  it("drops line numbers, anchors, punctuation, trailing slashes and the ./ prefix from a path", () => {
    expect(
      namesOf({
        source: "`src/lib/seo.ts:104-165` `src/lib/seo.ts#L3` `(src/lib/seo.ts),` `src/lib/` `./src/lib/seo.ts` `src/lib/seo.ts:main`",
      }),
    ).toStrictEqual(["path src/lib/seo.ts", "path src/lib/seo.ts", "path src/lib/seo.ts", "path src/lib", "path src/lib/seo.ts"])
  })

  it("reads no path from a URL, a site path, an anchor or a word without a folder", () => {
    expect(
      namesOf({ source: "`https://saasyland.com/docs/cli` `/admin/analytics` `#faq` `vite.config.ts` `bun run テスト`" }),
    ).toStrictEqual([])
  })

  it("reads paths and commands in a shell block, only imports and commands in other code, and nothing in output", () => {
    const source = [
      `${FENCE}sh`,
      "bunx playwright test e2e/specs/smoke.spec.ts && bun run check",
      FENCE,
      `${FENCE}ts`,
      'import { seo } from "~/src/lib/seo"',
      'const glob = "src/generated/**"',
      "// bun run check:content",
      FENCE,
      `${FENCE}text`,
      "src/lib/missing.ts",
      FENCE,
    ].join("\n")

    expect(namesOf({ source })).toStrictEqual(["path e2e/specs/smoke.spec.ts", "script check", "path src/lib/seo", "script check:content"])
  })

  it("reads the title of a code block, also of an output block", () => {
    expect(
      namesOf({
        source: `${FENCE}ts title="src/lib/seo.ts"\nexport const seo = 1\n${FENCE}\n${FENCE}text title="src/platform/checks/check-content.ts"\nok\n${FENCE}`,
      }),
    ).toStrictEqual(["path src/lib/seo.ts", "path src/platform/checks/check-content.ts"])
  })

  it("closes a block only on its own fence, so a shorter fence inside a longer one stays code", () => {
    const { blocks, prose } = codeBlocksOf(
      ["````md", "```ts", "`src/lib/inside.ts`", "```", "````", "`src/lib/seo.ts`", "```md", "```ts", "```"].join("\n"),
    )

    expect(blocks).toStrictEqual([
      { info: "md", line: 1, lines: ["```ts", "`src/lib/inside.ts`", "```"] },
      { info: "md", line: 7, lines: ["```ts"] },
    ])
    expect(prose).toStrictEqual([{ line: 6, text: "`src/lib/seo.ts`" }])
  })

  it("does not read a code block that is never closed as prose", () => {
    expect(codeBlocksOf(`${FENCE}sh\n\`src/lib/seo.ts\``)).toStrictEqual({ blocks: [], prose: [] })
  })

  it("reads relative links of a Markdown file from its folder and links to the repository on GitHub from any page", () => {
    const source = `[a](src/theme.ts) [b](https://example.com) [c](#top) [d](/docs) [e](<x>) [f](${APP_GITHUB_URL}/blob/main/src/lib/my%20file.ts#L1) [g](src/)`

    expect(namesOf({ file: NESTED_README, source })).toStrictEqual([
      "path remotion/src/theme.ts",
      "path remotion/src",
      "path src/lib/my file.ts",
    ])
    expect(namesOf({ source })).toStrictEqual(["path src/lib/my file.ts"])
  })

  it("reads only titles, imports and repository links in the blog and the CLI section", () => {
    const source = `\`src/lib/old.ts\` \`bun run old\` \`OLD_NAME\`\n\n${FENCE}ts title="src/lib/old.ts"\nimport { x } from "~/src/lib/old"\n${FENCE}`

    expect(namesOf({ file: POST, source })).toStrictEqual(["path src/lib/old.ts", "path src/lib/old"])
  })
})

describe("referenceProblems", () => {
  it("names the file, line, kind and name of every reference the repository does not have", () => {
    expect(problemsOf({ source: "`src/lib/old.ts`\n`bun run gone` `GONE_NAME`" })).toStrictEqual([
      `${PAGE}:1 names the path src/lib/old.ts, which the repository does not have`,
      `${PAGE}:2 names the script gone, which package.json does not define`,
      `${PAGE}:2 names the constant GONE_NAME, which the code does not define`,
    ])
  })

  it("accepts tracked files, folders, stems and paths that end a tracked path", () => {
    expect(
      problemsOf({
        source:
          "`src/lib/seo.ts` `src/lib` `content/docs/guides/add-a-module` `src/integrations/use-intl/i18n.config` `custom/admin/admin-users-pending.tsx`",
      }),
    ).toStrictEqual([])
  })

  it("accepts a placeholder, a glob or a brace list that some tracked path matches, and fails one that none matches", () => {
    expect(
      problemsOf({
        source:
          "`e2e/specs/<spec>.spec.ts` `messages/*/pages.landing.json` `src/**/*.{ts,tsx}` `.github/workflows/*.{yml,y*ml}` `src/routes/admin.{analytics}.tsx` `custom/admin/<name>-pending.tsx`",
      }),
    ).toStrictEqual([])
    expect(problemsOf({ source: "`e2e/specs/<spec>.test.ts`" })).toStrictEqual([
      `${PAGE}:1 names the path e2e/specs/<spec>.test.ts, which the repository does not have`,
    ])
  })

  it("judges a path from a deeper folder only when its first two folders end a tracked folder", () => {
    expect(
      problemsOf({
        source:
          "`custom/admin/old-pending.tsx` `custom/admin` `typescript/no-explicit-any` `vitest/rules/valid-title` `<path>/x/index.html`",
      }),
    ).toStrictEqual([`${PAGE}:1 names the path custom/admin/old-pending.tsx, which the repository does not have`])
  })

  it("judges a path from a top-level folder only inside a folder the repository has", () => {
    expect(problemsOf({ source: "`src/billing/invoice.ts` `src/old.ts`" })).toStrictEqual([
      `${PAGE}:1 names the path src/old.ts, which the repository does not have`,
    ])
  })

  it("leaves out paths Git ignores, templates, ellipses, paths outside the repository and text that is not ASCII", () => {
    const paths = [".vite-hooks/_", "src/lib/build-output.ts", `src/\${name}.ts`, "src/...", "../src/lib/old.ts", "src/intégrations/"]

    expect(problemsOf({ source: paths.map((path) => `\`${path}\``).join(" ") })).toStrictEqual([])
  })

  it("judges an import from ~/ wherever it points into the repository, and not a home folder", () => {
    expect(problemsOf({ source: `${FENCE}ts\nimport { a } from "~/src/old"\nimport { b } from "~/.npm/_logs"\n${FENCE}` })).toStrictEqual([
      `${PAGE}:2 names the path src/old, which the repository does not have`,
    ])
  })

  it("resolves a path of a Markdown file in a folder from that folder too", () => {
    expect(
      problemsOf({ file: NESTED_README, source: "`src/theme.ts` `../src/lib/seo.ts` `../src/lib/old.ts` [a](missing.md)" }),
    ).toStrictEqual([
      `${NESTED_README}:1 names the path ../src/lib/old.ts, which the repository does not have`,
      `${NESTED_README}:1 names the path remotion/missing.md, which the repository does not have`,
    ])
    expect(problemsOf({ file: "README.md", source: "[a](src/lib/seo.ts) `src/theme.ts`" })).toStrictEqual([
      "README.md:1 names the path src/theme.ts, which the repository does not have",
    ])
  })

  it("accepts a script written as a pattern when a script starts with the part before the placeholder", () => {
    expect(problemsOf({ source: "`bun run deploy:<environment>` `bun run check:*` `bun run build:<mode>`" })).toStrictEqual([
      `${PAGE}:1 names the script build:<mode>, which package.json does not define`,
    ])
  })

  it("does not judge the inline names of a blog post, but its titles", () => {
    expect(problemsOf({ file: POST, source: `\`src/lib/old.ts\`\n\n${FENCE}ts title="src/lib/old.ts"\nx\n${FENCE}` })).toStrictEqual([
      `${POST}:3 names the path src/lib/old.ts, which the repository does not have`,
    ])
  })
})

describe("isMissing", () => {
  it("judges a reference by its kind", () => {
    expect(
      isMissing({
        file: PAGE,
        reference: { context: PATH_CONTEXT.LINK, kind: REFERENCE_KIND.PATH, line: 1, name: ".gitignore" },
        repository: REPOSITORY,
      }),
    ).toBe(false)
    expect(
      isMissing({
        file: PAGE,
        reference: { context: PATH_CONTEXT.LINK, kind: REFERENCE_KIND.PATH, line: 1, name: "LICENSE" },
        repository: REPOSITORY,
      }),
    ).toBe(true)
  })
})

describe("ignore probes", () => {
  const references = referencesOf({
    file: PAGE,
    source: "`src/lib/a.ts` `src/lib/a.ts` `vitest/valid-title` `../x/y` `src/é/a` `bun run check`",
  })

  it("asks Git about each path under a top-level folder once, and about its contents", () => {
    expect(ignoreProbes({ folders: new Set(["src"]), references })).toStrictEqual(["src/lib/a.ts", "src/lib/a.ts/probe"])
  })

  it("reads a probe Git ignores as its folder", () => {
    expect(ignoredPaths(".vite-hooks/_/probe\n.source/cn-tables.ts\n")).toStrictEqual(new Set([".vite-hooks/_", ".source/cn-tables.ts"]))
  })

  it("asks Git which paths it ignores, and fails when Git cannot answer", () => {
    expect(gitIgnored({ probes: ["coverage/index.html", "src/lib/seo.ts"], root: ROOT })).toStrictEqual(new Set(["coverage/index.html"]))
    expect(gitIgnored({ probes: ["src/lib/seo.ts"], root: ROOT })).toStrictEqual(new Set())
    expect(() => gitIgnored({ probes: ["../outside"], root: ROOT })).toThrow("git check-ignore --no-index --stdin failed")
  })
})

describe("docsReferenceProblems", () => {
  it("reads the tracked prose of a repository against its tracked files, scripts, code and own packages", () => {
    const root = createTrackedDirectory(
      Object.fromEntries([
        [".gitignore", "/node_modules/\n"],
        ["README.md", "Run `bun run check` and read `src/lib/seo.ts` and `PACKAGE_CONSTANT`.\n"],
        [`node_modules/@${APP_GITHUB_OWNER}/stack/index.d.ts`, "export declare const PACKAGE_CONSTANT = 1\n"],
        [`node_modules/@${APP_GITHUB_OWNER}/stack/package.json`, "{}"],
        ["package.json", JSON.stringify({ scripts: { check: "bun run lint" } })],
        [PAGE, "`src/lib/old.ts` `bun run lint` `CODE_CONSTANT` `GONE_CONSTANT`\n"],
        ["src/lib/seo.ts", "export const CODE_CONSTANT = 1\n"],
      ]),
    )

    expect(trackedFiles(root)).toStrictEqual([".gitignore", "README.md", PAGE, "package.json", "src/lib/seo.ts"])
    expect(docsReferenceProblems(root)).toStrictEqual([
      `${PAGE}:1 names the path src/lib/old.ts, which the repository does not have`,
      `${PAGE}:1 names the script lint, which package.json does not define`,
      `${PAGE}:1 names the constant GONE_CONSTANT, which the code does not define`,
    ])
  })

  it("reads a tracked link to a folder, such as a skill's link in .claude/skills, as no code", () => {
    const link = ".claude/skills/fix-bug"
    const root = createTrackedDirectory({
      ".agents/skills/fix-bug/SKILL.md": "Run `bun run check`.\n",
      "package.json": JSON.stringify({ scripts: { check: "bun run lint" } }),
    })
    mkdirSync(dirname(join(root, link)), { recursive: true })
    symlinkSync("../../.agents/skills/fix-bug", join(root, link))
    spawnSync(systemExecutable({ name: SYSTEM_EXECUTABLE.GIT }), ["add", "--all"], { cwd: root })

    expect(trackedFiles(root)).toContain(link)
    expect(docsReferenceProblems(root)).toStrictEqual([])
  })

  it("prints the problems and fails, or prints that it passed, as the check of a repository", () => {
    const output = captureProgramOutput()

    checkDocsReferences(
      createTrackedDirectory({ [PAGE]: "`src/lib/old.ts`\n", "package.json": JSON.stringify({ scripts: {} }), "src/lib/seo.ts": "" }),
    )

    expect(output.stderr()).toBe(`${PAGE}:1 names the path src/lib/old.ts, which the repository does not have\n`)
    expect(output.exitCode()).toBe(FAILURE_EXIT_CODE)

    checkDocsReferences(
      createTrackedDirectory({ [PAGE]: "`src/lib/seo.ts`\n", "package.json": JSON.stringify({ scripts: {} }), "src/lib/seo.ts": "" }),
    )

    expect(output.stdout()).toBe(`${PASSED}\n`)
    expect(output.exitCode()).toBe(0)
  })

  it("reads no package declarations when the project has none installed", () => {
    expect(ownPackageDeclarations(createTrackedDirectory({ "package.json": "{}" }))).toStrictEqual([])
  })
})

describe("repository", () => {
  const files = trackedFiles(ROOT)

  it("lists the files Git tracks, their top-level folders and the prose it checks", () => {
    expect(files).toStrictEqual(expect.arrayContaining([SCRIPT, "README.md", "AGENTS.md"]))
    expect([...topFoldersOf(files)]).toStrictEqual(expect.arrayContaining(["content", "scripts", "src"]))
    expect([...topFoldersOf(["src/a/b.ts", "package.json", "e2e/c.ts"])]).toStrictEqual(["src", "e2e"])
    expect(proseFiles({ files: ["README.md", "src/a.ts"], root: ROOT }).map(({ file }) => file)).toStrictEqual(["README.md"])
  })

  it("reads docs pages, blog posts and Markdown files as prose, and not the changelog", () => {
    expect(
      ["README.md", "remotion/README.md", PAGE, POST, "content/changelog/1.en-US.mdx", "src/a.ts"].filter((file) => isProseFile(file)),
    ).toStrictEqual(["README.md", "remotion/README.md", PAGE, POST])
  })

  it("reads names from code, configuration and workflows, and not from prose, messages, public files or binaries", () => {
    expect(
      [
        "src/a.ts",
        ".github/workflows/ci.yml",
        ".env.example",
        "content/a.mdx",
        "messages/en-US/a.json",
        "public/llms.txt",
        "src/a.png",
        "bun.lock",
      ].filter((file) => isCodeFile(file)),
    ).toStrictEqual(["src/a.ts", ".github/workflows/ci.yml", ".env.example"])
    expect(wordsOf(["const PAGE_HTML_MAX_KILOBYTES = 1", "$x", "42"])).toStrictEqual(new Set(["const", "PAGE_HTML_MAX_KILOBYTES", "$x"]))
  })

  it("reads the declarations of the packages the project publishes under its own scope", () => {
    expect(ownPackageDeclarations(ROOT).join("\n")).toContain("CI_REPOSITORY_VARIABLE")
  })

  it("reads the scripts of package.json", () => {
    expect(packageScripts(ROOT)).toContain("check:docs-references")
  })

  it("runs in the check, right after the content check", () => {
    expect(scripts["check:docs-references"]).toBe(`bun ${SCRIPT}`)
    expect(scripts["check"]).toContain("bun run check:content && bun run check:docs-references && ")
  })

  it("prints the problems and fails, or prints that it passed", () => {
    const failure = vi.spyOn(console, "error").mockReturnValue()
    const success = vi.spyOn(process.stdout, "write").mockReturnValue(true)

    expect(reportedStatus({ passed: PASSED, problems: ["a", "b"] })).toBe(FAILURE_EXIT_CODE)
    expect(failure).toHaveBeenCalledWith("a\nb")
    expect(reportedStatus({ passed: PASSED, problems: [] })).toBe(0)
    expect(success).toHaveBeenCalledWith(`${PASSED}\n`)
  })
})
