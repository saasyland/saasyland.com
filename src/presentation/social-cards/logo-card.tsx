import type { JSX } from "react"

import { SocialCardLogo } from "~/src/presentation/social-cards/social-card-logo"

export const LogoCard = (): JSX.Element => (
  <div
    style={{
      alignItems: "center",
      backgroundColor: "var(--background)",
      color: "var(--foreground)",
      display: "flex",
      height: "100%",
      justifyContent: "center",
      width: "100%",
    }}
  >
    <SocialCardLogo size="56.25%" />
  </div>
)
