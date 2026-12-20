import type { ComponentProps, JSX } from "react"

import { AUTH_PROVIDER } from "~/src/integrations/better-auth/auth.constants"

import type { OAUTH_PROVIDERS } from "~/src/data/auth"

import { Github } from "~/src/presentation/components/custom/icons/github"
import { Google } from "~/src/presentation/components/custom/icons/google"

const ICONS = { [AUTH_PROVIDER.GITHUB]: Github, [AUTH_PROVIDER.GOOGLE]: Google } as const

interface ProviderIconProps extends ComponentProps<"svg"> {
  readonly provider: (typeof OAUTH_PROVIDERS)[number]["id"]
}

export const ProviderIcon = ({ provider, ...props }: ProviderIconProps): JSX.Element => {
  const Icon = ICONS[provider]

  return <Icon {...props} />
}
