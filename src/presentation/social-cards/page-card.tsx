import type { JSX } from "react"

import { SOCIAL_CARD_FONTS } from "~/src/integrations/takumi/takumi.fonts"

import { APP_NAME } from "~/src/presentation/branding"
import { SocialCardFrame } from "~/src/presentation/social-cards/social-card-frame"
import { SocialCardLogo } from "~/src/presentation/social-cards/social-card-logo"

const LONG_TITLE_LENGTH = 48

interface PageCardProps {
  readonly section?: string | undefined
  readonly title: string
}

export const PageCard = ({ section, title }: PageCardProps): JSX.Element => (
  <SocialCardFrame>
    <div style={{ alignItems: "center", display: "flex", gap: "1rem" }}>
      <SocialCardLogo size="2.5rem" />
      <span style={{ fontSize: "2.125rem", fontWeight: "600", letterSpacing: "-0.02em" }}>{APP_NAME}</span>
    </div>
    <div style={{ display: "flex", flexDirection: "column", flexGrow: "1", gap: "1.5rem", justifyContent: "center" }}>
      {section !== undefined && (
        <span
          style={{
            color: "var(--ring)",
            fontFamily: SOCIAL_CARD_FONTS.MONO,
            fontSize: "1.625rem",
            fontWeight: "500",
            letterSpacing: "0.08em",
            textTransform: "uppercase",
          }}
        >
          {section}
        </span>
      )}
      <span
        style={{
          fontSize: title.length > LONG_TITLE_LENGTH ? "3.75rem" : "4.75rem",
          fontWeight: "600",
          letterSpacing: "-0.035em",
          lineClamp: "4",
          lineHeight: "1.08",
          maxWidth: "65rem",
          textWrap: "balance",
        }}
      >
        {title}
      </span>
    </div>
  </SocialCardFrame>
)
