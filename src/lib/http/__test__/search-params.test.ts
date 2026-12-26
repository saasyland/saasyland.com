import { describe, expect, it } from "vite-plus/test"
import * as zod from "zod"

import { onlyDeclaredSearch, searchChoice, searchFlag, searchParam, searchText } from "~/src/lib/http/search-params"

const VIEWS = ["grid", "table"] as const
const CODE_LENGTH = 6
const LIST_SEARCH = zod.object({ page: searchText(), query: searchText() })
const ADDRESS_ORDER = [
  ["query", "polar"],
  ["page", "2"],
] as const

type ListSearch = zod.infer<typeof LIST_SEARCH>

const withInjectedParam = (search: ListSearch): ListSearch & { readonly injected: string } => ({ ...search, injected: "secret" })

describe("search params", () => {
  it.each([
    { expected: "123456", value: "123456" },
    { expected: undefined, value: "12345" },
    { expected: undefined, value: undefined },
    { expected: undefined, value: 123_456 },
  ])("reads $value as a param matching its schema: $expected", ({ expected, value }) => {
    expect(searchParam(zod.string().length(CODE_LENGTH)).parse(value)).toBe(expected)
  })

  it.each([
    { expected: "token", value: "token" },
    { expected: undefined, value: undefined },
    { expected: undefined, value: "" },
    { expected: undefined, value: 123 },
    { expected: undefined, value: ["token"] },
  ])("reads $value as text $expected", ({ expected, value }) => {
    expect(searchText().parse(value)).toBe(expected)
  })

  it.each([
    { expected: true, value: true },
    { expected: false, value: false },
    { expected: undefined, value: undefined },
    { expected: undefined, value: "yes" },
  ])("reads $value as flag $expected", ({ expected, value }) => {
    expect(searchFlag().parse(value)).toBe(expected)
  })

  it.each([
    { expected: "table", value: "table" },
    { expected: "grid", value: undefined },
    { expected: "grid", value: "list" },
  ])("reads $value as choice $expected", ({ expected, value }) => {
    expect(searchChoice({ choices: VIEWS, fallback: "grid" }).parse(value)).toBe(expected)
  })

  it("keeps only the params a route declares, in the order the address gives them, whatever the inner middlewares return", () => {
    const address: ListSearch = Object.fromEntries(ADDRESS_ORDER)

    const search = onlyDeclaredSearch<ListSearch>(LIST_SEARCH)({ next: withInjectedParam, search: address })

    expect(Object.entries(search)).toStrictEqual(ADDRESS_ORDER)
  })
})
