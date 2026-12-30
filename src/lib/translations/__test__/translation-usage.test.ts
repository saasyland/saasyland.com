import { describe, expect, it } from "vite-plus/test"

import { SYNTAX_TREE } from "~/src/modules/_core/constants/syntax-tree"
import { TRANSLATIONS } from "~/src/modules/_core/constants/translations"

import { present } from "~/src/lib/testing/lib/present"
import { analyzeTranslations } from "~/src/lib/translations/translation-usage"

const USE = 'import { useTranslations } from "use-intl/react"'
const CREATE = 'import { createTranslator } from "use-intl"'
const PLACEHOLDER = "$"

const usageOf = (sources: Readonly<Record<string, string>>) =>
  analyzeTranslations({ files: Object.keys(sources), read: (file) => sources[file] ?? "" })

const partsOf = (sources: Readonly<Record<string, string>>): (readonly string[])[] => usageOf(sources).reads.map(({ parts }) => parts)

describe("analyzeTranslations reads", () => {
  it("resolves a key through object keys, array elements, constants and re-exports, and reads the whole namespace from a value it cannot resolve, such as a parameter", () => {
    expect(
      partsOf({
        "src/keys.tsx": `${USE}
const KEYS = { "title": "heading", 1: "one", plain: "body" } as const
const WORD = "word"
const [first, second] = ["alpha", "beta"]
const [fromCall] = makeList()
const [, awaited] = await Promise.all(["gamma", "delta"])
const [hole] = [, "x"]
const [spread] = [...LIST]
let mutable = "changing"
let [loose] = ["loose"]
const A = B
const B = A
export const Keys = ({ flag }: { flag: boolean }) => {
  const t = useTranslations("page")
  const read = ([parameter]: string[]) => t(parameter)
  for (const [entry] of LIST) {
    t(entry)
  }
  return [t(KEYS.title), t(WORD.length), t(first), t(second), t(fromCall), t(awaited), t(hole), t(spread), t(mutable), t(loose), t(A), t(flag && "yes" || "no"), read]
}`,
      }),
    ).toStrictEqual([
      ["page.", ""],
      ["page.", ""],
      ["page.heading"],
      ["page.", ""],
      ["page.alpha"],
      ["page.beta"],
      ["page.", ""],
      ["page.delta"],
      ["page.", ""],
      ["page.", ""],
      ["page.", ""],
      ["page.", ""],
      ["page.", ""],
      ["page.", ""],
      ["page.yes"],
      ["page.no"],
    ])
  })

  it("takes createTranslator's namespace through re-exports, and reads nothing through a namespace it cannot resolve", () => {
    expect(
      partsOf({
        "src/names.ts": 'import fallback from "fallback"\nexport { STEPS } from "./namespace"\nexport { GONE } from "./missing"',
        "src/namespace.ts": 'export const STEPS = "emails.steps"',
        "src/send.ts": `${CREATE}
import { GONE, STEPS } from "~/src/names"
export const send = (messages: Messages, locale: string) => {
  const t = createTranslator({ locale, messages, namespace: STEPS })
  const lost = createTranslator({ locale, messages, namespace: GONE })
  const factory = createTranslator
  return [t("sent"), lost("lost"), factory]
}`,
      }),
    ).toStrictEqual([["emails.steps.sent"]])
  })

  it("follows a translator that is loaded beside other values to the variable that holds it", () => {
    expect(
      partsOf({
        "src/send.ts": `import { loadTranslator } from "~/src/integrations/use-intl/i18n.messages"
export const send = async (locale: string) => {
  const [name, t] = await Promise.all([loadName(), loadTranslator({ locale, namespace: "emails.steps" })])
  const [first] = await Promise.all([loadName(), loadTranslator({ locale, namespace: "emails.unnamed" })])
  const [, last] = await Promise.all([loadTranslator({ locale, namespace: "emails.skipped" }), loadName()])
  const [raced] = await Promise.race([loadTranslator({ locale, namespace: "emails.raced" })])
  const all = await Promise.all([loadTranslator({ locale, namespace: "emails.all" })])
  const list = [loadTranslator({ locale, namespace: "emails.list" })]
  return [t("sent", { name }), first("first"), last("last"), raced("raced"), all, list]
}`,
      }),
    ).toStrictEqual([["emails.steps.sent"]])
  })

  it("reads the whole namespace wherever a translator escapes, and a key wherever a wrapped translator is called", () => {
    const usage = usageOf({
      "src/escape.tsx": `${USE}
export const Escape = () => {
  const t = useTranslations("escape")!
  return [t(), t["rich"]("computed"), t.unknown("method"), t.rich, format(t), t.markup("bold")]
}
export const Direct = () => useTranslations("direct")("now")
export const Returned = () => {
  return useTranslations("returned")
}
export function Named() {
  return useTranslations("named")("title")
}`,
    })

    expect(usage.reads.map(({ method, owner, parts }) => ({ method, owner, parts }))).toStrictEqual([
      { method: TRANSLATIONS.TRANSLATOR_METHOD.CALL, owner: "Escape", parts: ["escape.", ""] },
      { method: TRANSLATIONS.TRANSLATOR_METHOD.CALL, owner: "Escape", parts: ["escape.", ""] },
      { method: TRANSLATIONS.TRANSLATOR_METHOD.CALL, owner: "Escape", parts: ["escape.", ""] },
      { method: TRANSLATIONS.TRANSLATOR_METHOD.CALL, owner: "Escape", parts: ["escape.", ""] },
      { method: TRANSLATIONS.TRANSLATOR_METHOD.CALL, owner: "Escape", parts: ["escape.", ""] },
      { method: TRANSLATIONS.TRANSLATOR_METHOD.MARKUP, owner: "Escape", parts: ["escape.bold"] },
      { method: TRANSLATIONS.TRANSLATOR_METHOD.CALL, owner: "Direct", parts: ["direct.now"] },
      { method: TRANSLATIONS.TRANSLATOR_METHOD.CALL, owner: "Named", parts: ["named.title"] },
    ])
  })

  it("names the owner of a read after its top-level declaration, the default export or nothing", () => {
    const usage = usageOf({
      "src/default.tsx": `${USE}
export default function () {
  const t = useTranslations("default")
  return t("title")
}`,
      "src/pattern.ts": `${CREATE}
export const { label } = { label: createTranslator({ locale: "en-US", messages: {}, namespace: "pattern" })("label") }`,
    })

    expect(usage.reads.map(({ owner, parts }) => ({ owner, parts }))).toStrictEqual([
      { owner: SYNTAX_TREE.DEFAULT_EXPORT, parts: ["default.title"] },
      { owner: "", parts: ["pattern.label"] },
    ])
  })
})

describe("analyzeTranslations renders", () => {
  it(`follows a key into the elements that render it, through function declarations, props and \`${PLACEHOLDER}{}\` classes`, () => {
    const usage = usageOf({
      "src/card.tsx": "export const Card = () => <div />",
      "src/page.tsx": `${USE}
import { Card } from "~/src/card"
import { Plain } from "~/src/plain"
function Heading({ children }: { children: string }) {
  return <h2 className={\`title ${PLACEHOLDER}{SIZE}\`}>{children}</h2>
}
const Loose = (props: { title: string }) => <p>{props.title}</p>
const Tag = "section"
export const Page = ({ open }: { open: boolean }) => {
  const t = useTranslations("page")
  const caption = t("caption")
  const { length } = t("measured")
  return (
    <UI.Section {...open} hidden>
      <Heading>{t("heading")}</Heading>
      <Loose title={t("loose")} />
      <Card ignored={t("ignored")} />
      <Plain label={t("plain")} />
      <Tag title={t("tag")} />
      {t("test") ? <svg:rect /> : null}
      <p xlink:href="#">{caption}</p>
      {length}
    </UI.Section>
  )
}`,
      "src/plain.tsx": "export const Plain = ({ label }: { label: string }) => <span>{label}</span>",
    })

    expect(usage.reads.map(({ chains, parts }) => ({ chains, parts }))).toStrictEqual([
      {
        chains: [
          [
            { classes: [], name: "p" },
            { classes: [], name: "" },
          ],
        ],
        parts: ["page.caption"],
      },
      { chains: [], parts: ["page.measured"] },
      {
        chains: [
          [
            { classes: ["title"], name: "h2" },
            { classes: [], name: "Heading" },
            { classes: [], name: "" },
          ],
        ],
        parts: ["page.heading"],
      },
      { chains: [[]], parts: ["page.loose"] },
      { chains: [[]], parts: ["page.ignored"] },
      {
        chains: [
          [
            { classes: [], name: "span" },
            { classes: [], name: "" },
          ],
        ],
        parts: ["page.plain"],
      },
      { chains: [[]], parts: ["page.tag"] },
      { chains: [], parts: ["page.test"] },
    ])
  })

  it("lists the components a file renders, imports and re-exports, but none from a file outside the project", () => {
    const usage = usageOf({
      "src/card.tsx": "export const Card = () => <div />",
      "src/index.ts": 'export { Card } from "./card"\nexport { Gone } from "./missing"\nexport { helper } from "./card"',
      "src/page.tsx": 'import { Card } from "~/src/index"\nexport const Page = () => <Card />',
    })

    expect(usage.components.get("src/index.ts")).toStrictEqual(new Map([["Card", [{ file: "src/card.tsx", name: "Card" }]]]))
    expect(usage.components.get("src/page.tsx")).toStrictEqual(new Map([["Page", [{ file: "src/index.ts", name: "Card" }]]]))
  })

  it("records the names a file spells in plain and tagged templates, and the names its JSX attributes give a component", () => {
    const usage = usageOf({
      "src/card.tsx": "export const Card = () => <div />",
      "src/names.tsx": `import { Card } from "~/src/card"
const PLAIN = \`plain-name\`
const RAW = String.raw\`\\unicode\`
export const Names = () => <Card {...PROPS} disabled tone="quiet" size={"large"} />`,
    })

    expect([...present(usage.own.get("src/names.tsx"))]).toStrictEqual(expect.arrayContaining(["plain-name", "quiet", "large"]))
    expect(usage.given.get("src/card.tsx")).toStrictEqual(new Set(["quiet", "large"]))
  })
})
