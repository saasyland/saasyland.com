import { createContext, use } from "react"

import { noop } from "@tanstack/react-query"

import type { PageMotion } from "~/src/modules/_core/types/page-motion"

interface HighlightState {
  readonly element: PageMotion["highlightElement"]
  readonly lit: string | undefined
  readonly name: string
  readonly setFocused: (id: string | undefined) => void
  readonly setHovered: (id: string | undefined) => void
}

export const HighlightContext = createContext<HighlightState>({
  element: "div",
  lit: undefined,
  name: "",
  setFocused: noop,
  setHovered: noop,
})

export const useHighlight = (): HighlightState => use(HighlightContext)
