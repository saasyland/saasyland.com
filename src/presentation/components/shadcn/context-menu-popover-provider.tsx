import { type JSX, type PropsWithChildren, type RefObject, use, useMemo } from "react"

import { PopoverContext } from "react-aria-components"

export const ContextMenuPopoverProvider = ({
  children,
  triggerRef,
}: Readonly<PropsWithChildren<{ triggerRef: RefObject<HTMLDivElement | null> }>>): JSX.Element => {
  const popover = use(PopoverContext)

  const value = useMemo(() => {
    if (typeof popover !== "object" || !popover) {
      return { triggerRef }
    }

    return { ...popover, triggerRef }
  }, [popover, triggerRef])

  return <PopoverContext value={value}>{children}</PopoverContext>
}
