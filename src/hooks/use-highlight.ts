import { createContext, use } from "react"

import { noop } from "@tanstack/react-query"

export type HighlightElement = "div" | "dl" | "ol" | "ul"

interface HighlightState {
  readonly element: HighlightElement
  readonly lit?: string | undefined
  readonly name: string
  readonly setFocused: (id?: string) => void
  readonly setHovered: (id?: string) => void
}

export const HighlightContext = createContext<HighlightState>({
  element: "div",
  name: "",
  setFocused: noop,
  setHovered: noop,
})

export const useHighlight = (): HighlightState => use(HighlightContext)
