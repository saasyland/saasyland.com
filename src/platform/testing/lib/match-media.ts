import { noop } from "@tanstack/react-query"
import { vi } from "vite-plus/test"

export const stubMatchMedia = (matches: (query: string) => boolean): void => {
  vi.stubGlobal("matchMedia", (query: string) => ({
    addEventListener: noop,
    matches: matches(query),
    media: query,
    removeEventListener: noop,
  }))
}
