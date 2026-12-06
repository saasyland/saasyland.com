import { type ComponentProps, type FocusEvent, type JSX, createContext, use, useMemo, useState } from "react"

import { AnimatePresence } from "motion/react"
import * as m from "motion/react-m"

import { PRESS } from "~/src/integrations/motion/motion.tokens"

import { cn } from "~/src/lib/cn"

type HighlightElement = "div" | "dl" | "ol" | "ul"

interface HighlightState {
  readonly element: HighlightElement
  readonly lit?: string | undefined
  readonly name: string
  readonly setFocused: (id?: string) => void
  readonly setHovered: (id?: string) => void
}

const ITEM_ELEMENTS = { div: "div", ol: "li", ul: "li" } as const

const HIDDEN = { opacity: 0 }
const SHOWN = { opacity: 1 }

const ignoreHighlight = (): void => {}

const HighlightContext = createContext<HighlightState>({
  element: "div",
  name: "",
  setFocused: ignoreHighlight,
  setHovered: ignoreHighlight,
})

type HighlightGroupProps = Pick<ComponentProps<"div">, "children" | "style"> &
  Required<Pick<ComponentProps<"div">, "className">> & {
    readonly element?: HighlightElement
    readonly name: string
  }

export const HighlightGroup = ({ children, className, element = "div", name, style }: HighlightGroupProps): JSX.Element => {
  const [hovered, setHovered] = useState<string>()
  const [focused, setFocused] = useState<string>()
  const state = useMemo<HighlightState>(
    () => ({ element, lit: hovered ?? focused, name, setFocused, setHovered }),
    [element, focused, hovered, name],
  )

  const leave = (): void => {
    setHovered(undefined)
  }

  const blur = (event: FocusEvent<HTMLElement>): void => {
    if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) {
      return
    }
    setFocused(undefined)
  }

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

const HighlightGlow = ({ isLit, name }: Readonly<{ isLit: boolean; name: string }>): JSX.Element => (
  <AnimatePresence>
    {isLit && (
      <m.div
        animate={SHOWN}
        aria-hidden
        className="pointer-events-none absolute inset-0 z-10 rounded-[inherit] bg-muted/45"
        exit={HIDDEN}
        initial={HIDDEN}
        key={name}
        layoutCrossfade={false}
        layoutId={name}
        transition={PRESS}
      />
    )}
  </AnimatePresence>
)

type HighlightItemProps = Pick<ComponentProps<"div">, "children" | "className"> & {
  readonly contentClassName?: string
  readonly id: string
  readonly isDisabled?: boolean
}

export const HighlightItem = ({ children, className, contentClassName, id, isDisabled = false }: HighlightItemProps): JSX.Element => {
  const { element, lit, name, setFocused, setHovered } = use(HighlightContext)
  const isLit = lit === id

  const enter = (): void => {
    if (isDisabled) {
      setHovered(undefined)
      return
    }
    setHovered(id)
  }

  const focus = (event: FocusEvent<HTMLElement>): void => {
    if (isDisabled || event.currentTarget.querySelector(":focus-visible") === null) {
      setFocused(undefined)
      return
    }
    setFocused(id)
  }

  if (element === "dl") {
    return (
      <div
        className={cn("relative [&>dd]:relative [&>dd]:z-20 [&>dt]:relative [&>dt]:z-20", className, contentClassName)}
        onFocus={focus}
        onMouseEnter={enter}
      >
        <HighlightGlow isLit={isLit} name={name} />
        {children}
      </div>
    )
  }

  const Item = ITEM_ELEMENTS[element]

  return (
    <Item className={cn("relative", className)} onFocus={focus} onMouseEnter={enter}>
      <HighlightGlow isLit={isLit} name={name} />
      <div className={cn("relative z-20", contentClassName)}>{children}</div>
    </Item>
  )
}
