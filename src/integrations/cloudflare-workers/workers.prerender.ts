import { isRequestRenderedRoute } from "../../routes.ts"
import { WORKERS } from "./workers.constants.ts"

export const shouldPrerender = ({ path }: { readonly path: string }): boolean => {
  if (path.includes("?") || path.includes("#") || WORKERS.FILE_EXTENSION.test(path)) {
    return false
  }

  return !isRequestRenderedRoute(path.replace(WORKERS.LOCALE_PREFIX, ""))
}
