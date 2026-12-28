import { type ComponentProps, type FocusEvent, type JSX, useState } from "react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import type { PageMotion } from "~/src/modules/_core/types/page-motion"

import { HighlightContext } from "~/src/hooks/site/use-highlight"

import { focusLeft } from "~/src/lib/browser/focus"

interface HighlightGroupProps extends Pick<ComponentProps<"div">, "children" | "className"> {
  readonly element?: PageMotion["highlightElement"]
  readonly name: string
}

export const HighlightGroup = ({ children, className, element = "div", name }: HighlightGroupProps): JSX.Element => {
  const [hovered, setHovered] = useState<string>()
  const [focused, setFocused] = useState<string>()

  const leave = (): void => {
    setHovered(undefined)
  }

  const blur = (event: FocusEvent<HTMLElement>): void => {
    if (focusLeft(event)) {
      setFocused(undefined)
    }
  }

  const state = { element, lit: hovered ?? focused, name, setFocused, setHovered }

  if (element === "div") {
    return (
      <HighlightContext value={state}>
        <div className={cn("isolate", className)} onBlur={blur} onMouseLeave={leave}>
          {children}
        </div>
      </HighlightContext>
    )
  }

  const List = element

  return (
    <HighlightContext value={state}>
      <div onBlur={blur} onMouseLeave={leave}>
        <List className={cn("isolate", className)}>{children}</List>
      </div>
    </HighlightContext>
  )
}
