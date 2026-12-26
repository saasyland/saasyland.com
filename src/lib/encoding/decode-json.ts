import { attempt } from "~/src/lib/errors/result"

export const decodeJson = (text: string): unknown[] => {
  const parsed = attempt((): unknown => JSON.parse(text))

  return parsed.ok ? [parsed.value] : []
}
