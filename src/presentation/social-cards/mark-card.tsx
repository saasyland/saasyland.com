import type { JSX } from "react"

import { SocialCardLogo } from "~/src/presentation/social-cards/social-card-logo"

export const MarkCard = (): JSX.Element => (
  <div style={{ color: "var(--foreground)", display: "flex", height: "100%", width: "100%" }}>
    <SocialCardLogo size="100%" />
  </div>
)
