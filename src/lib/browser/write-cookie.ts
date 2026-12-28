import type { Http } from "~/src/modules/_core/types/http"

import { serializeCookie } from "~/src/lib/http/cookie"

export const writeCookie = ({ name, options, value }: Http["cookieToWrite"]): void => {
  document.cookie = serializeCookie({ name, options: { ...options, secure: globalThis.location.protocol === "https:" }, value })
}
