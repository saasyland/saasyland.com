import type { JSX, PropsWithChildren } from "react"

import { hasPermission } from "~/src/integrations/better-auth/auth.access"

import { useRole } from "~/src/hooks/use-role"

import { CardFooter } from "~/src/presentation/components/shadcn/card"

export const UserLicenseActions = ({ children }: PropsWithChildren): JSX.Element | undefined => {
  const role = useRole()
  const canManageLicense = hasPermission({ permission: { license: ["resend", "revoke"] }, role })

  if (!canManageLicense) {
    return
  }

  return <CardFooter className="flex-wrap gap-2">{children}</CardFooter>
}
