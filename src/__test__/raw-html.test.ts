import { globSync, readFileSync } from "node:fs"
import { describe, expect, it } from "vite-plus/test"

import { HTTP } from "~/src/modules/_core/constants/http"

import { codeUnitOrder } from "~/src/lib/collections/sort-order"

const RAW_HTML_PROP = "dangerouslySetInnerHTML"
const SOURCE_FILES = globSync("{src,e2e}/**/*.{ts,tsx}", { exclude: ["e2e/**/__screenshots__/**"] })

const ALLOWED_FILES: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  [HTTP.CONTENT_TYPE.LD_JSON]: {
    "src/modules/_core/constants/http.ts": "defines HTTP.CONTENT_TYPE.LD_JSON, which every other file reads",
  },
  [RAW_HTML_PROP]: {
    "e2e/fixtures/hydration.ts": "reads the prop to tell the nodes React wrote as raw HTML from nodes that never hydrated",
    "src/__test__/raw-html.test.ts": "names the prop it looks for",
    "src/presentation/components/custom/document/structured-data.tsx":
      "serializes every JSON-LD script with toScriptJson, which escapes what could end it",
  },
}

const filesContaining = (text: string): string[] =>
  SOURCE_FILES.filter((file) => readFileSync(file, "utf8").includes(text)).toSorted(codeUnitOrder)

describe("raw HTML and JSON-LD scripts", () => {
  it.each(Object.entries(ALLOWED_FILES))("writes %s only in the files allowed to, each for its reason", (text, allowed) => {
    expect(filesContaining(text)).toStrictEqual(Object.keys(allowed).toSorted(codeUnitOrder))
  })
})
