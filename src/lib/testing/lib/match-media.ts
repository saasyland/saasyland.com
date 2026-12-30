import { noop } from "@tanstack/react-query"
import { vi } from "vite-plus/test"

import { PAGE_MOTION } from "~/src/modules/_core/constants/page-motion"

export const stubMatchMedia = (matches: (query: string) => boolean): void => {
  vi.stubGlobal("matchMedia", (query: string) => ({
    addEventListener: noop,
    matches: matches(query),
    media: query,
    removeEventListener: noop,
  }))
}

export const prefersReducedMotion = (matches: boolean): void => {
  stubMatchMedia((query) => matches && query === PAGE_MOTION.REDUCED_QUERY)
}
