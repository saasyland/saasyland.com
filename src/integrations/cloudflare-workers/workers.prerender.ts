import { isRequestRenderedRoute } from "../../routes.ts"
import { FILE_EXTENSION, LOCALE_PREFIX } from "./workers.constants.ts"

export const shouldPrerender = ({ path }: { readonly path: string }): boolean => {
  if (path.includes("?") || path.includes("#") || FILE_EXTENSION.test(path)) {
    return false
  }

  return !isRequestRenderedRoute(path.replace(LOCALE_PREFIX, ""))
}
