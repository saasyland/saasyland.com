import type { ComponentPropsWithRef } from "react"

import { type UseLinkPropsOptions, useLinkProps } from "@tanstack/react-router"

import { useHashScroll } from "~/src/hooks/use-hash-scroll"

interface SectionLink extends Pick<UseLinkPropsOptions, "onClick"> {
  readonly hash: string
  readonly to: string
}

export const useSectionLink = (link: SectionLink): ComponentPropsWithRef<"a"> => {
  const hashScroll = useHashScroll()

  return { ...useLinkProps({ ...link, ...hashScroll(link.to), activeProps: {} }), "aria-current": undefined }
}
