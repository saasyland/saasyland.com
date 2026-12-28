import { describe, expect, it } from "vite-plus/test"
import type * as zod from "zod"

import { searchParamsZodSchemas } from "~/src/modules/_core/zod/search-params"
import { testingZodSchemas } from "~/src/modules/_core/zod/testing"

import { onlyDeclaredSearch } from "~/src/lib/http/search-params"

const VIEWS = ["grid", "table"] as const
const ADDRESS_ORDER = [
  ["query", "polar"],
  ["page", "2"],
] as const

type ListSearch = zod.infer<typeof testingZodSchemas.listSearch>

const withInjectedParam = (search: ListSearch): ListSearch & { readonly injected: string } => ({ ...search, injected: "secret" })

describe("search params", () => {
  it.each([
    { expected: "EUR", value: "EUR" },
    { expected: undefined, value: "EU" },
    { expected: undefined, value: undefined },
    { expected: undefined, value: 978 },
  ])("reads $value as a param matching its schema: $expected", ({ expected, value }) => {
    expect(searchParamsZodSchemas.param(testingZodSchemas.searchCode).parse(value)).toBe(expected)
  })

  it.each([
    { expected: "token", value: "token" },
    { expected: undefined, value: undefined },
    { expected: undefined, value: "" },
    { expected: undefined, value: 123 },
    { expected: undefined, value: ["token"] },
  ])("reads $value as text $expected", ({ expected, value }) => {
    expect(searchParamsZodSchemas.text().parse(value)).toBe(expected)
  })

  it.each([
    { expected: true, value: true },
    { expected: false, value: false },
    { expected: undefined, value: undefined },
    { expected: undefined, value: "yes" },
  ])("reads $value as flag $expected", ({ expected, value }) => {
    expect(searchParamsZodSchemas.flag().parse(value)).toBe(expected)
  })

  it.each([
    { expected: "table", value: "table" },
    { expected: "grid", value: undefined },
    { expected: "grid", value: "list" },
  ])("reads $value as choice $expected", ({ expected, value }) => {
    expect(searchParamsZodSchemas.choice({ choices: VIEWS, fallback: "grid" }).parse(value)).toBe(expected)
  })

  it.each([
    { expected: "table", value: "table" },
    { expected: undefined, value: undefined },
    { expected: undefined, value: "list" },
  ])("reads $value as option $expected", ({ expected, value }) => {
    expect(searchParamsZodSchemas.option(VIEWS).parse(value)).toBe(expected)
  })

  it.each([
    { expected: 2, value: 2 },
    { expected: undefined, value: 1 },
    { expected: undefined, value: 2.5 },
    { expected: undefined, value: "2" },
  ])("reads $value as the number $expected", ({ expected, value }) => {
    expect(searchParamsZodSchemas.number({ min: 2 }).parse(value)).toBe(expected)
  })

  it("keeps only the params a route declares, in the order the address gives them, whatever the inner middlewares return", () => {
    const address: ListSearch = Object.fromEntries(ADDRESS_ORDER)

    const search = onlyDeclaredSearch<ListSearch>(testingZodSchemas.listSearch)({ next: withInjectedParam, search: address })

    expect(Object.entries(search)).toStrictEqual(ADDRESS_ORDER)
  })
})
