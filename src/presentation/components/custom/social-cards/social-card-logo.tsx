import type { ComponentProps, JSX } from "react"

import { APP_LOGO_PATH } from "~/src/presentation/branding"

export const SocialCardLogo = (props: ComponentProps<"svg">): JSX.Element => (
  <svg aria-hidden fill="currentColor" viewBox="0 0 24 24" {...props}>
    <path d={APP_LOGO_PATH} />
  </svg>
)
