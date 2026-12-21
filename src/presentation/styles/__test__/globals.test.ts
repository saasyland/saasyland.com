import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { type Plugin, createServer } from "vite-plus"
import { afterAll, describe, expect, it, onTestFinished } from "vite-plus/test"

import {
  scanApplicationSources,
  tailwindSourcesPlugin,
  tailwindcssVitePlugins,
  unusedPrimitives,
  writeTailwindExclusions,
} from "~/src/integrations/tailwindcss/tailwindcss.vite"

const PRIMITIVES = "src/presentation/components/shadcn"
const EXCLUSIONS = ".source/tailwind-exclusions.css"
const PAGE = "src/routes/page.tsx"
const STYLESHEET = "src/presentation/styles/globals.css"
const OTHER_STYLESHEET = "src/presentation/styles/print.css"
const CSS_FILE = /\.css$/u
const CAPTURED = "/* captured */"
const TAILWIND_IMPORT = '@import "tailwindcss";'
const SCANNED_IMPORTS = `@import "tailwindcss" source("../..");\n@import "../../../${EXCLUSIONS}";`

const importOf = (name: string): string => `import { Part } from "~/src/presentation/components/shadcn/${name}"\n`

const TEST_EXCLUSIONS = [
  '@source not "../src/**/*.{test,spec}.{ts,tsx}";\n',
  '@source not "../src/**/__test__/**";\n',
  '@source not "../src/platform/testing/**";\n',
].join("")

const exclusionOf = (name: string): string => `@source not "../${PRIMITIVES}/${name}.tsx";\n`

const UNUSED_EXCLUSIONS = TEST_EXCLUSIONS + ["calendar", "calendar/calendar-day", "tabs"].map((name) => exclusionOf(name)).join("")

const project = mkdtempSync(join(tmpdir(), "primitives-"))

const write = ({ path, source }: { readonly path: string; readonly source: string }): void => {
  mkdirSync(dirname(join(project, path)), { recursive: true })
  writeFileSync(join(project, path), source)
}

const files = {
  [`${PRIMITIVES}/badge.tsx`]: "",
  [`${PRIMITIVES}/button.tsx`]: "",
  [`${PRIMITIVES}/calendar.tsx`]: importOf("calendar/calendar-day"),
  [`${PRIMITIVES}/calendar/calendar-day.tsx`]: "",
  [`${PRIMITIVES}/dialog.tsx`]: importOf("button") + importOf("dialog/dialog-close"),
  [`${PRIMITIVES}/dialog/dialog-close.tsx`]: importOf("badge"),
  [`${PRIMITIVES}/tabs.tsx`]: "",
  [PAGE]: importOf("dialog"),
  "src/platform/testing/render.tsx": importOf("calendar"),
  "src/routes/__test__/page.test.tsx": importOf("tabs"),
}

for (const [path, source] of Object.entries(files)) {
  write({ path, source })
}

const exclusions = (): string => readFileSync(join(project, EXCLUSIONS), "utf8")

afterAll(() => {
  rmSync(project, { force: true, recursive: true })
})

describe("unused shadcn primitives", () => {
  it("finds the primitives that no application source imports, directly or through another primitive or a file of its folder", () => {
    expect(unusedPrimitives(project)).toStrictEqual(["calendar", "tabs"])
  })

  it("scans src and imports the exclusions right after the Tailwind import, from the stylesheet's folder", () => {
    const stylesheet = join(project, "src/presentation/styles/globals.css")

    expect(scanApplicationSources({ css: `${TAILWIND_IMPORT}\n@import "./fonts.css";\n`, root: project, stylesheet })).toBe(
      `${SCANNED_IMPORTS}\n@import "./fonts.css";\n`,
    )
    expect(exclusions()).toBe(UNUSED_EXCLUSIONS)
  })

  it("rewrites the exclusions only when a source starts or stops importing a primitive, so Tailwind recompiles only then", () => {
    writeTailwindExclusions(project)
    const written = statSync(join(project, EXCLUSIONS)).mtimeMs

    expect(writeTailwindExclusions(project)).toBe(false)
    expect(statSync(join(project, EXCLUSIONS)).mtimeMs).toBe(written)

    write({ path: PAGE, source: importOf("dialog") + importOf("calendar") })

    expect(writeTailwindExclusions(project)).toBe(true)
    expect(exclusions()).toBe(TEST_EXCLUSIONS + exclusionOf("tabs"))

    write({ path: PAGE, source: importOf("dialog") })

    expect(writeTailwindExclusions(project)).toBe(true)
    expect(exclusions()).toBe(UNUSED_EXCLUSIONS)
  })

  it("keeps the stylesheet free of any hand-written list, which the plugin derives for the project's own areas", () => {
    const css = readFileSync("src/presentation/styles/globals.css", "utf8")

    expect(css).toContain(TAILWIND_IMPORT)
    expect(css).not.toContain("../")
    expect(css).not.toContain("@source")
    expect(tailwindSourcesPlugin()).toMatchObject({ enforce: "pre", name: "tailwind-sources" })
  })

  it("imports the exclusions into the stylesheet when Vite transforms it, and leaves other stylesheets alone", async () => {
    const transformed: string[] = []
    const capture: Plugin = {
      enforce: "pre",
      name: "capture",
      transform: {
        filter: { id: CSS_FILE },

        handler: (code) => {
          transformed.push(code)

          return CAPTURED
        },
      },
    }
    write({ path: STYLESHEET, source: TAILWIND_IMPORT })
    write({ path: OTHER_STYLESHEET, source: TAILWIND_IMPORT })
    const server = await createServer({
      configFile: false,
      logLevel: "silent",
      plugins: [tailwindSourcesPlugin(), capture],
      root: project,
      server: { middlewareMode: true, ws: false },
    })
    onTestFinished(async () => {
      await server.close()
    })

    await server.environments.ssr.transformRequest(`/${STYLESHEET}`)
    await server.environments.ssr.transformRequest(`/${OTHER_STYLESHEET}`)

    expect(transformed).toStrictEqual([SCANNED_IMPORTS, TAILWIND_IMPORT])
    expect(exclusions()).toBe(UNUSED_EXCLUSIONS)
  })

  it("runs the exclusions before Tailwind's own plugins", async () => {
    const plugins = await tailwindcssVitePlugins()
    const [primitives, ...tailwind] = plugins.flat()

    expect(primitives).toMatchObject({ name: "tailwind-sources" })
    expect(tailwind.map(({ name }) => name)).toContain("@tailwindcss/vite:generate:build")
  })
})
