import type { JSX, PropsWithChildren } from "react"

import type { Permission } from "~/src/integrations/better-auth/auth.access"

import { usePermits } from "~/src/hooks/use-permissions"

import { CardFooter } from "~/src/presentation/components/shadcn/card"

const ACTIONS_PERMISSION: Permission = { license: ["resend", "revoke"] }

export const UserLicenseActions = ({ children }: PropsWithChildren): JSX.Element | undefined => {
  const permits = usePermits()

  if (!permits(ACTIONS_PERMISSION)) {
    return
  }

  return <CardFooter className="flex-wrap gap-2">{children}</CardFooter>
}
