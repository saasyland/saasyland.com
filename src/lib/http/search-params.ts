import type { SearchMiddleware } from "@tanstack/react-router"
import type * as zod from "zod"

const declaredSearch = <Search extends object>({
  search,
  shape,
}: Pick<zod.ZodObject, "shape"> & { readonly search: Readonly<Search> }): Search => {
  const declared = { ...search }

  for (const param of Object.keys(declared).filter((name) => !Object.hasOwn(shape, name))) {
    Reflect.deleteProperty(declared, param)
  }

  return declared
}

export const onlyDeclaredSearch =
  <Search extends object>({ shape }: zod.ZodObject): SearchMiddleware<Search> =>
  ({ next, search }) =>
    declaredSearch({ search: next(search), shape })
