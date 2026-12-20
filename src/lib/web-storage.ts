import type { WEB_STORAGE } from "~/src/modules/_core/constants/web-storage"

type WebStorage = (typeof WEB_STORAGE)[keyof typeof WEB_STORAGE]

export const withWebStorage = <Result>({
  read,
  storage,
  unavailable,
}: {
  readonly read: (area: Storage) => Result
  readonly storage: WebStorage
  readonly unavailable: Result
}): Result => {
  try {
    return read(globalThis[storage])
  } catch {
    return unavailable
  }
}

export const subscribeToWebStorage = (onChange: () => void): (() => void) => {
  globalThis.addEventListener("storage", onChange)

  return () => {
    globalThis.removeEventListener("storage", onChange)
  }
}
