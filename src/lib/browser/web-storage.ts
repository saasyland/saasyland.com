import type { STORAGE } from "~/src/modules/_core/constants/storage"

import { attempt } from "~/src/lib/errors/result"

export const withWebStorage = <Result>({
  read,
  storage,
  unavailable,
}: {
  readonly read: (area: Storage) => Result
  readonly storage: typeof STORAGE.LOCAL | typeof STORAGE.SESSION
  readonly unavailable: Result
}): Result => {
  const result = attempt(() => read(globalThis[storage]))

  return result.ok ? result.value : unavailable
}

export const subscribeToWebStorage = (onChange: () => void): (() => void) => {
  globalThis.addEventListener("storage", onChange)

  return () => {
    globalThis.removeEventListener("storage", onChange)
  }
}
