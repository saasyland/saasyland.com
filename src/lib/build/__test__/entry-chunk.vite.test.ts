import { resolve } from "node:path"
import { type Plugin, build } from "vite-plus"
import { describe, expect, it } from "vite-plus/test"

import { entryChunkOf } from "~/src/lib/build/entry-chunk.vite"

const SOURCE_DIRECTORY = resolve(import.meta.dirname, "../../..")
const ENTRY = resolve(SOURCE_DIRECTORY, "entry.js")
const BUTTON = resolve(SOURCE_DIRECTORY, "button.js")
const LIMITS = resolve(SOURCE_DIRECTORY, "limits.js")
const PAGE = resolve(SOURCE_DIRECTORY, "page.js")
const PAGE_LIMITS = resolve(SOURCE_DIRECTORY, "page-limits.js")
const PACKAGE = "/node_modules/package/index.js"

const MODULES = new Map([
  [BUTTON, `import { render } from "${PACKAGE}"\nexport const button = () => render("button")`],
  [ENTRY, `import { button } from "${BUTTON}"\nimport { LIMITS } from "${LIMITS}"\nconsole.log(button(), LIMITS)\nvoid import("${PAGE}")`],
  [LIMITS, "export const LIMITS = { files: 3 }"],
  [PACKAGE, "export const render = (name) => document.createElement(name)"],
  [
    PAGE,
    `import { button } from "${BUTTON}"\nimport { LIMITS } from "${LIMITS}"\nimport { PAGE_LIMITS } from "${PAGE_LIMITS}"\nconsole.log(button(), LIMITS, PAGE_LIMITS)`,
  ],
  [PAGE_LIMITS, "export const PAGE_LIMITS = { rows: 20 }"],
])

describe(entryChunkOf, () => {
  it("puts the modules of ours that the entry script loads and that import no package into one file", async () => {
    const chunks = new Map<string, readonly string[]>()

    const modules: Plugin = {
      generateBundle: (_, bundle) => {
        for (const file of Object.values(bundle).filter((output) => output.type === "chunk")) {
          chunks.set(file.name, file.moduleIds)
        }
      },

      load: (id) => MODULES.get(id),
      name: "modules",
      resolveId: (id) => id,
    }

    await build({
      build: {
        modulePreload: false,
        rolldownOptions: {
          input: ENTRY,
          output: { codeSplitting: { groups: [{ includeDependenciesRecursively: false, name: entryChunkOf }] } },
        },
        write: false,
      },
      configFile: false,
      logLevel: "silent",
      plugins: [modules],
    })

    expect(chunks.get("shared")).toStrictEqual([LIMITS])
  })

  it("leaves a module that the build does not know where it is", () => {
    expect(entryChunkOf(LIMITS, { getModuleInfo: () => null })).toBeUndefined()
  })
})
