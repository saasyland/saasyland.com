import type { JSX } from "react"

import { SocialCardLogo } from "~/src/presentation/components/custom/social-cards/social-card-logo"

export const MarkCard = (): JSX.Element => (
  <div className="flex size-full text-foreground">
    <SocialCardLogo className="size-full" />
  </div>
)
