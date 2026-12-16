import { globSync, readFileSync } from "node:fs"
import { describe, expect, it } from "vite-plus/test"

const COMPONENT_FILES = globSync("src/**/*.tsx", { exclude: ["src/**/__test__/**", "src/platform/testing/**"] })
const FORM_ELEMENT = /<form(?=[\s>])(?:=>|[^>])*>/gu
const POST_METHOD = 'method="post"'

const formsWithoutPost = (source: string): string[] =>
  [...source.matchAll(FORM_ELEMENT)].map(([element]) => element).filter((element) => !element.includes(POST_METHOD))

describe("form method", () => {
  it.each(['<form className="grid" onSubmit={submit}>', '<form\n  method="get"\n  noValidate\n>'])(
    "finds a form that a native submission would send with GET: %s",
    (source) => {
      expect(formsWithoutPost(source)).toHaveLength(1)
    },
  )

  it.each([
    '<form method="post" noValidate>',
    '<form\n  className="grid"\n  method="post"\n  onSubmit={submit}\n>',
    '<form.Field name="email">',
  ])("passes a form that posts, and TanStack Form's fields: %s", (source) => {
    expect(formsWithoutPost(source)).toStrictEqual([])
  })

  it("runs on every form in src, so a submission before the page hydrates never puts what was typed in the address", () => {
    expect(COMPONENT_FILES.filter((file) => formsWithoutPost(readFileSync(file, "utf8")).length > 0)).toStrictEqual([])
  })
})
