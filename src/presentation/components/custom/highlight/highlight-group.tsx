import { type ComponentProps, type FocusEvent, type JSX, useState } from "react"

import { HighlightContext, type HighlightElement } from "~/src/hooks/use-highlight"

import { cn } from "~/src/lib/cn"

interface HighlightGroupProps extends Pick<ComponentProps<"div">, "children" | "className" | "style"> {
  readonly element?: HighlightElement
  readonly name: string
}

export const HighlightGroup = ({ children, className, element = "div", name, style }: HighlightGroupProps): JSX.Element => {
  const [hovered, setHovered] = useState<string>()
  const [focused, setFocused] = useState<string>()

  const leave = (): void => {
    setHovered(undefined)
  }

  const blur = (event: FocusEvent<HTMLElement>): void => {
    if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) {
      return
    }

    setFocused(undefined)
  }

  const state = { element, lit: hovered ?? focused, name, setFocused, setHovered }

  if (element === "div") {
    return (
      <HighlightContext value={state}>
        <div className={cn("isolate", className)} onBlur={blur} onMouseLeave={leave} style={style}>
          {children}
        </div>
      </HighlightContext>
    )
  }

  const List = element

  return (
    <HighlightContext value={state}>
      <div onBlur={blur} onMouseLeave={leave}>
        <List className={cn("isolate", className)} style={style}>
          {children}
        </List>
      </div>
    </HighlightContext>
  )
}
