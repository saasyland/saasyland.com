import type { ComponentProps, JSX } from "react"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"

import { Github } from "~/src/presentation/components/custom/icons/github"
import { Google } from "~/src/presentation/components/custom/icons/google"

const ICONS = { [AUTH.PROVIDER.GITHUB]: Github, [AUTH.PROVIDER.GOOGLE]: Google } as const

interface ProviderIconProps extends ComponentProps<"svg"> {
  readonly provider: (typeof AUTH.OAUTH.PROVIDERS)[number]["id"]
}

export const ProviderIcon = ({ provider, ...props }: ProviderIconProps): JSX.Element => {
  const Icon = ICONS[provider]

  return <Icon {...props} />
}
