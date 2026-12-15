export const WEB_STORAGE = { LOCAL: "localStorage", SESSION: "sessionStorage" } as const

type WebStorage = (typeof WEB_STORAGE)[keyof typeof WEB_STORAGE]

export const withWebStorage = <Result>(storage: WebStorage, read: (area: Storage) => Result, unavailable: Result): Result => {
  try {
    return read(globalThis[storage])
  } catch {
    return unavailable
  }
}
