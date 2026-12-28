import type { ComponentProps, FocusEvent, JSX } from "react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { useHighlight } from "~/src/hooks/site/use-highlight"

import { HighlightGlow } from "~/src/presentation/components/custom/highlight/highlight-glow"

const ITEM_ELEMENTS = { div: "div", ol: "li", ul: "li" } as const

interface HighlightItemProps extends Pick<ComponentProps<"div">, "children" | "className"> {
  readonly id: string
  readonly isDisabled?: boolean
}

export const HighlightItem = ({ children, className, id, isDisabled = false }: HighlightItemProps): JSX.Element => {
  const { element, setFocused, setHovered } = useHighlight()

  const enter = (): void => {
    if (isDisabled) {
      setHovered(undefined)

      return
    }

    setHovered(id)
  }

  const focus = (event: FocusEvent<HTMLElement>): void => {
    if (isDisabled || !event.currentTarget.querySelector(":focus-visible")) {
      setFocused(undefined)

      return
    }

    setFocused(id)
  }

  if (element === "dl") {
    return (
      <div
        className={cn("relative [&>dd]:relative [&>dd]:z-20 [&>dt]:relative [&>dt]:z-20", className)}
        onFocus={focus}
        onMouseEnter={enter}
      >
        <HighlightGlow itemId={id} />
        {children}
      </div>
    )
  }

  const Item = ITEM_ELEMENTS[element]

  return (
    <Item className={cn("relative", className)} onFocus={focus} onMouseEnter={enter}>
      <HighlightGlow itemId={id} />
      {children}
    </Item>
  )
}
