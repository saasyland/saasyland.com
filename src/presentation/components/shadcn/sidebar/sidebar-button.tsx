import type { JSX } from "react"

import { Button as ButtonPrimitive, type ButtonProps, Link as LinkPrimitive, type LinkProps } from "react-aria-components"

export const SidebarButton = (props: (LinkProps & { href: string }) | ButtonProps): JSX.Element =>
  "href" in props ? <LinkPrimitive {...props} /> : <ButtonPrimitive {...props} />
