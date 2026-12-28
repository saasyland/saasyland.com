import type { ComponentPropsWithRef } from "react"

import { type UseLinkPropsOptions, useLinkProps } from "@tanstack/react-router"

import { useHashScroll } from "~/src/hooks/site/use-hash-scroll"

export const useSectionLink = (
  link: Pick<UseLinkPropsOptions, "onClick"> & {
    readonly hash: string
    readonly to: string
  },
): ComponentPropsWithRef<"a"> => {
  const hashScroll = useHashScroll()

  return { ...useLinkProps({ ...link, ...hashScroll(link.to), activeProps: {} }), "aria-current": undefined }
}
