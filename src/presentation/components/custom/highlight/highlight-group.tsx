import { type ComponentProps, type FocusEvent, type JSX, useState } from "react"

import { HighlightContext, type HighlightElement } from "~/src/hooks/use-highlight"

import { cn } from "~/src/lib/cn"

interface HighlightGroupProps extends Pick<ComponentProps<"div">, "children" | "className"> {
  readonly element?: HighlightElement
  readonly name: string
}

export const HighlightGroup = ({ children, className, element = "div", name }: HighlightGroupProps): JSX.Element => {
  const [hovered, setHovered] = useState("")
  const [focused, setFocused] = useState("")

  const leave = (): void => {
    setHovered("")
  }

  const blur = (event: FocusEvent<HTMLElement>): void => {
    if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) {
      return
    }

    setFocused("")
  }

  const state = { element, lit: hovered.length > 0 ? hovered : focused, name, setFocused, setHovered }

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
