import { APP_LOGO_PATH } from "../../../src/presentation/branding"

import { THEME } from "../theme"

export function Mark({ size }: Readonly<{ size: number }>) {
  return (
    <svg fill={THEME.foreground} height={size} viewBox="0 0 24 24" width={size}>
      <path d={APP_LOGO_PATH} />
    </svg>
  )
}
