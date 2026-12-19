import type { ComponentProps, JSX } from "react"

import { SiteEntryLink } from "~/src/presentation/components/custom/navigation/site-entry-link"

export const HeaderLink = (props: Readonly<Omit<ComponentProps<typeof SiteEntryLink>, "children" | "className">>): JSX.Element => (
  <SiteEntryLink
    className="relative rounded-md px-2 py-1.5 text-body-sm whitespace-nowrap text-muted-foreground transition-colors duration-200 ease-exp hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring data-[status=active]:text-foreground"
    {...props}
  >
    {({ isActive }) => isActive && <span aria-hidden className="absolute inset-x-0 -bottom-0.5 mx-auto size-0.75 rounded-full bg-ring" />}
  </SiteEntryLink>
)
