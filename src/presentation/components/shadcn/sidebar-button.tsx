import type { JSX } from "react"

import { Button as ButtonPrimitive, type ButtonProps, Link as LinkPrimitive, type LinkProps } from "react-aria-components"

export type SidebarButtonProps = (LinkProps & { href: string }) | (ButtonProps & { href?: never })

export const SidebarButton = (props: SidebarButtonProps): JSX.Element => {
  if (props.href === undefined) {
    return <ButtonPrimitive {...props} />
  }

  return <LinkPrimitive {...props} />
}
