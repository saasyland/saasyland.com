import { globSync, readFileSync, realpathSync } from "node:fs"
import { join } from "node:path"
import { type Plugin, build, createServer } from "vite-plus"
import { beforeEach, describe, expect, it, onTestFinished, vi } from "vite-plus/test"

import { changelogPages } from "~/src/integrations/fumadocs/fumadocs.changelog.vite"
import { FUMADOCS } from "~/src/integrations/fumadocs/fumadocs.constants"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { TIME } from "~/src/modules/_core/constants/time"
import type { Testing } from "~/src/modules/_core/types/testing"
import { testingZodSchemas } from "~/src/modules/_core/zod/testing"

import { createGitRepository } from "~/src/lib/testing/lib/git-repository"
import { isoDate } from "~/src/lib/time/iso-date"

const MODULE = "virtual:changelog-pages"
const RESOLVED = `\0${MODULE}`
const OLDER_PAGE = `${I18N.DEFAULT_LOCALE}/2.mdx`
const SECOND_LOCALE = I18N.SUPPORTED_LOCALE.DE_DE
const pageOf = (locale: string): string => `content/docs/project/changelog.${locale}.mdx`
const CHANGELOG_PAGE = '<ChangelogEntries unreleased="Unreleased" />\n'
const FIRST_DAY = Date.parse("2026-11-01T12:00:00Z")
const FIRST_PULL_REQUEST = 100
const RUN_VARIABLES = ["GITHUB_BASE_REF", "GITHUB_REF", "RELEASE_TAG"]
const CAPTURED = "export {}"
const DAYS_EXPORT = "export const CHANGELOG_DAYS = "

const dayOf = (day: number): string => new Date(FIRST_DAY + day * TIME.MILLISECONDS_PER_DAY).toISOString()

const dateOf = (day: number): string => isoDate(dayOf(day))

const addDay = ({ day, repository }: { readonly day: number; readonly repository: Testing["gitRepository"] }): void => {
  const pullRequest = String(FIRST_PULL_REQUEST + day)

  repository.writeFile({
    file: `${FUMADOCS.CHANGELOG.DIRECTORY}/${pullRequest}.${I18N.DEFAULT_LOCALE}.mdx`,
    source: `- Change of day ${day}.\n`,
  })
  repository.commit({ committedAt: dayOf(day), subject: `📚 docs: day ${day} (#${pullRequest})` })
}

const repositoryWithDays = (count: number): Testing["gitRepository"] => {
  const repository = createGitRepository()

  repository.writeFile({ file: pageOf(I18N.DEFAULT_LOCALE), source: CHANGELOG_PAGE })
  repository.writeFile({ file: pageOf(SECOND_LOCALE), source: CHANGELOG_PAGE })
  repository.writeFile({ file: "content/docs/project/changelog.no locale.mdx", source: CHANGELOG_PAGE })
  for (const day of Array.from({ length: count }, (_, index) => index)) {
    addDay({ day, repository })
  }

  return repository
}

const serve = async ({
  plugins = [],
  repository,
}: {
  readonly plugins?: readonly Plugin[]
  readonly repository: Testing["gitRepository"]
}) => {
  const server = await createServer({
    configFile: false,
    logLevel: "silent",
    plugins: [changelogPages(), ...plugins],
    root: repository.path,
    server: { middlewareMode: true, watch: null, ws: false },
  })
  onTestFinished(() => server.close())

  return server
}

const containerOf = async (repository: Testing["gitRepository"]) => {
  const server = await serve({ repository })

  return server.environments.ssr.pluginContainer
}

beforeEach(() => {
  for (const variable of RUN_VARIABLES) {
    vi.stubEnv(variable, "")
  }
})

describe("the changelog pages module", () => {
  it("lists each locale's days and imports every older page lazily, under its locale and number", async () => {
    const pluginContainer = await containerOf(repositoryWithDays(FUMADOCS.CHANGELOG.DAYS_PER_PAGE + 1))

    await expect(pluginContainer.resolveId(MODULE)).resolves.toMatchObject({ id: RESOLVED })

    const [days = "", pages] = testingZodSchemas.text.parse(await pluginContainer.load(RESOLVED)).split("\n")

    expect(JSON.parse(days.slice(DAYS_EXPORT.length))).toStrictEqual({
      [I18N.DEFAULT_LOCALE]: Array.from({ length: FUMADOCS.CHANGELOG.DAYS_PER_PAGE + 1 }, (_, day) =>
        dateOf(FUMADOCS.CHANGELOG.DAYS_PER_PAGE - day),
      ),
      [SECOND_LOCALE]: [],
    })
    expect(days.startsWith(DAYS_EXPORT)).toBe(true)
    expect(pages).toBe(`export const CHANGELOG_PAGES = {"${OLDER_PAGE}": () => import("${MODULE}/${OLDER_PAGE}")}`)
  })

  it("serves an older page's MDX source, and refuses a page the changelog does not have", async () => {
    const pluginContainer = await containerOf(repositoryWithDays(FUMADOCS.CHANGELOG.DAYS_PER_PAGE + 1))

    await expect(pluginContainer.resolveId(`${MODULE}/${OLDER_PAGE}`)).resolves.toMatchObject({ id: `${RESOLVED}/${OLDER_PAGE}` })
    await expect(pluginContainer.load(`${RESOLVED}/${OLDER_PAGE}`)).resolves.toContain("<ChangelogPager page={2} pages={2} />")
    await expect(pluginContainer.load(`${RESOLVED}/${I18N.DEFAULT_LOCALE}/3.mdx`)).rejects.toThrow(
      `No changelog page ${I18N.DEFAULT_LOCALE}/3.mdx in ${FUMADOCS.CHANGELOG.DIRECTORY}`,
    )
    await expect(pluginContainer.load(`${RESOLVED}/latest`)).rejects.toThrow("No changelog page undefined")
  })

  it("leaves every other module to the other plugins", async () => {
    const pluginContainer = await containerOf(repositoryWithDays(1))

    await expect(pluginContainer.resolveId("virtual:changelog-pagesx")).resolves.toBeNull()
  })
})

describe("the changelog page", () => {
  it("is filled with the days of its locale's changelog before the MDX compiler reads it", async () => {
    const pages: string[] = []
    const repository = repositoryWithDays(1)
    const server = await serve({
      plugins: [
        {
          enforce: "pre",
          name: "capture",
          transform: {
            filter: { id: /changelog\.[\w-]+\.mdx$/u },

            handler: (code) => {
              pages.push(code)

              return CAPTURED
            },
          },
        },
      ],
      repository,
    })

    await server.environments.ssr.transformRequest(`/${pageOf(I18N.DEFAULT_LOCALE)}`)

    const [page] = pages

    expect(pages).toHaveLength(1)
    expect(page).toContain(`- Change of day 0. <ChangelogLinks pullRequest="${FIRST_PULL_REQUEST}" />`)
    expect(page).not.toContain("<ChangelogEntries")
  })
})

describe("the dev server", () => {
  it("watches every changelog entry, and builds the pages again only when one of them changes", async () => {
    const repository = repositoryWithDays(1)
    const server = await serve({ repository })
    const { pluginContainer } = server.environments.ssr
    const root = realpathSync(repository.path)

    await expect(pluginContainer.load(RESOLVED)).resolves.toContain(dateOf(0))
    expect(pluginContainer.watchFiles).toContain(
      join(root, FUMADOCS.CHANGELOG.DIRECTORY, `${FIRST_PULL_REQUEST}.${I18N.DEFAULT_LOCALE}.mdx`),
    )

    addDay({ day: 1, repository })
    await server.pluginContainer.watchChange(join(root, "README.md"), { event: "update" })

    await expect(pluginContainer.load(RESOLVED)).resolves.not.toContain(dateOf(1))

    await server.pluginContainer.watchChange(
      join(root, FUMADOCS.CHANGELOG.DIRECTORY, `${FIRST_PULL_REQUEST + 1}.${I18N.DEFAULT_LOCALE}.mdx`),
      {
        event: "create",
      },
    )

    await expect(pluginContainer.load(RESOLVED)).resolves.toContain(dateOf(1))
  })
})

describe("the production build", () => {
  it("bundles the changelog days", async () => {
    const repository = repositoryWithDays(1)
    repository.writeFile({ file: "entry.js", source: `import { CHANGELOG_DAYS } from "${MODULE}"\nconsole.log(CHANGELOG_DAYS)\n` })

    await build({
      build: { outDir: "dist", rolldownOptions: { input: join(repository.path, "entry.js") } },
      configFile: false,
      logLevel: "silent",
      plugins: [changelogPages()],
      root: repository.path,
    })

    const [bundle = ""] = globSync("dist/**/*.js", { cwd: repository.path })

    expect(readFileSync(join(repository.path, bundle), "utf8")).toContain(dateOf(0))
  })
})
