import type { ComponentProps, JSX } from "react"

import { type ToOptions, useRouter } from "@tanstack/react-router"

import { revealSelectedTab } from "~/src/lib/reveal-selected-tab"

import { TabsTrigger } from "~/src/presentation/components/shadcn/tabs"

interface TabsLinkProps extends Omit<ComponentProps<typeof TabsTrigger>, "href" | "onFocus" | "onHoverStart" | "ref"> {
  href: ToOptions
}

export const TabsLink = ({ href, ...props }: TabsLinkProps): JSX.Element => {
  const router = useRouter()

  const preload = (): void => {
    void router.preloadRoute(href)
  }

  return <TabsTrigger {...props} href={href} onFocus={preload} onHoverStart={preload} ref={revealSelectedTab} />
}
