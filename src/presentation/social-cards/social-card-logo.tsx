import type { JSX } from "react"

import { APP_LOGO_PATH } from "~/src/presentation/branding"

interface SocialCardLogoProps {
  readonly size: string
}

export const SocialCardLogo = ({ size }: SocialCardLogoProps): JSX.Element => (
  <svg fill="currentColor" style={{ height: size, width: size }} viewBox="0 0 24 24">
    <path d={APP_LOGO_PATH} />
  </svg>
)
