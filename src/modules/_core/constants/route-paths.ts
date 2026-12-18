import { ROUTES } from "~/src/routes"

const KEY_SEPARATOR = "."

interface RouteTree {
  readonly [key: string]: RouteTree | string
}

type RouteEntry = readonly [name: string, path: string]

const entriesOf = ({ prefix, tree }: { readonly prefix: string; readonly tree: RouteTree }): RouteEntry[] =>
  Object.entries(tree).flatMap(([key, value]): RouteEntry[] => {
    const name = `${prefix}${key}`

    return typeof value === "string" ? [[name, value]] : entriesOf({ prefix: `${name}${KEY_SEPARATOR}`, tree: value })
  })

export const ROUTE_PATHS: ReadonlyMap<string, string> = new Map(entriesOf({ prefix: "", tree: ROUTES }))
