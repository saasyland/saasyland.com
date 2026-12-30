import { describe, expect, it } from "vite-plus/test"
import { parseSync } from "vite/rolldown/utils"

import { testingZodSchemas } from "~/src/modules/_core/zod/testing"

import { scriptCall, toScriptJson } from "~/src/lib/encoding/script-json"

const HOSTILE_VALUES = [
  "</script><script>globalThis.injected = true</script>",
  "<!--<script>",
  "]]>&amp;<img src=x onerror=alert(1)>",
  "\u2028globalThis.injected = true\u2029",
  { "</script>": ["<", ">", "&", "\u2028", "\u2029"] },
]

const ASSIGNMENT = "globalThis.value = "
const LITERAL_TYPES = ["ArrayExpression", "Literal", "ObjectExpression"]

const writeTitle = ({ title }: { readonly title: string }): void => {
  document.title = title
}

describe(toScriptJson, () => {
  it.each(HOSTILE_VALUES)("leaves no character of %j that can end a script element or a line", (value) => {
    expect(toScriptJson(value)).not.toMatch(/[<>&\u2028\u2029]/u)
  })

  it.each(HOSTILE_VALUES)("parses %j back to the same value as JSON", (value) => {
    expect(JSON.parse(toScriptJson(value))).toStrictEqual(value)
  })

  it.each(HOSTILE_VALUES)("keeps %j inside the one script element it is written into", (value) => {
    const code = `globalThis.value = ${toScriptJson(value)}`
    const page = new DOMParser().parseFromString(`<script>${code}</script><p></p>`, "text/html")

    expect(Array.from(page.scripts, (script) => script.text)).toStrictEqual([code])
  })

  it.each(HOSTILE_VALUES)("parses %j as one JavaScript literal that spans the whole JSON, with nothing before or after it", (value) => {
    const literal = toScriptJson(value)
    const { errors, program } = parseSync("script.js", `${ASSIGNMENT}${literal}`)
    const [statement, ...rest] = program.body
    const { right } = testingZodSchemas.assignedValue.parse(statement).expression

    expect(errors).toStrictEqual([])
    expect(rest).toStrictEqual([])
    expect(LITERAL_TYPES).toContain(right.type)
    expect([right.start, right.end]).toStrictEqual([ASSIGNMENT.length, ASSIGNMENT.length + literal.length])
  })

  it("writes each unsafe character as its JSON unicode escape", () => {
    expect(toScriptJson("<>&\u2028\u2029")).toBe(String.raw`"\u003c\u003e\u0026\u2028\u2029"`)
  })
})

describe(scriptCall, () => {
  it("writes a call of the function with its options, in which nothing ends the script", () => {
    expect(scriptCall({ options: { title: "</script>" }, run: writeTitle })).toBe(
      `(${writeTitle.toString()})({"title":"\\u003c/script\\u003e"})`,
    )
  })
})
