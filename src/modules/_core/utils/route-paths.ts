import { ROUTES } from "~/src/routes"

const entriesOf = ({ prefix, tree }: { readonly prefix: string; readonly tree: object }): (readonly [name: string, path: string])[] =>
  Object.entries(tree).flatMap(([key, value]: [string, object | string]) => {
    const name = `${prefix}${key}`

    return typeof value === "string" ? [[name, value]] : entriesOf({ prefix: `${name}.`, tree: value })
  })

export const routePaths = (): ReadonlyMap<string, string> => new Map(entriesOf({ prefix: "", tree: ROUTES }))
