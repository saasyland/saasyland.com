import type { JSX } from "react"

import { APP_NAME } from "~/src/presentation/branding"
import { SocialCardFrame } from "~/src/presentation/social-cards/social-card-frame"
import { SocialCardLogo } from "~/src/presentation/social-cards/social-card-logo"

export const SiteCard = (): JSX.Element => (
  <SocialCardFrame>
    <div style={{ alignItems: "center", display: "flex", flexGrow: "1", gap: "2rem" }}>
      <SocialCardLogo size="6rem" />
      <span style={{ fontSize: "6.5rem", fontWeight: "600", letterSpacing: "-0.035em" }}>{APP_NAME}</span>
    </div>
  </SocialCardFrame>
)
