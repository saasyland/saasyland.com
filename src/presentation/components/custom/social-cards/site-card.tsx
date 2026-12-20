import type { JSX } from "react"

import { SocialCardFrame } from "~/src/presentation/components/custom/social-cards/social-card-frame"
import { SocialCardLogo } from "~/src/presentation/components/custom/social-cards/social-card-logo"

import { APP_NAME } from "~/src/presentation/branding"

export const SiteCard = (): JSX.Element => (
  <SocialCardFrame>
    <div className="flex grow items-center gap-8">
      <SocialCardLogo className="size-24" />
      <span className="text-[6.5rem] font-semibold tracking-[-0.035em]">{APP_NAME}</span>
    </div>
  </SocialCardFrame>
)
