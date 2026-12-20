import type { JSX } from "react"

import { Button as ButtonPrimitive, type ButtonProps, Link as LinkPrimitive, type LinkProps } from "react-aria-components"

export type SidebarButtonProps = (LinkProps & { href: string }) | ButtonProps

export const SidebarButton = (props: SidebarButtonProps): JSX.Element =>
  "href" in props ? <LinkPrimitive {...props} /> : <ButtonPrimitive {...props} />
