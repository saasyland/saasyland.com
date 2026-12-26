import { attempt } from "~/src/lib/errors/result"

export const decodeUri = (text: string): string => {
  const decoded = attempt(() => decodeURIComponent(text))

  return decoded.ok ? decoded.value : text
}
