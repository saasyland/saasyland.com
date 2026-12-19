import type { JSX } from "react"

import { SocialCardLogo } from "~/src/presentation/social-cards/social-card-logo"

export const LogoCard = (): JSX.Element => (
  <div className="flex size-full items-center justify-center bg-background text-foreground">
    <SocialCardLogo className="size-[56.25%]" />
  </div>
)
