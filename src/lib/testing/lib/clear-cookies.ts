import { writeCookie } from "~/src/lib/browser/write-cookie"

export const clearCookies = (): void => {
  for (const entry of document.cookie.split(";")) {
    const [name = ""] = entry.split("=")
    writeCookie({ name: name.trim(), options: { maxAge: 0 }, value: "" })
  }
}
