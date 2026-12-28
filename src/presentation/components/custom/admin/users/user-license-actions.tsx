import type { JSX, PropsWithChildren } from "react"

import { usePermission } from "~/src/hooks/auth/use-permission"

import { CardFooter } from "~/src/presentation/components/shadcn/card"

export const UserLicenseActions = ({ children }: PropsWithChildren): JSX.Element | undefined => {
  const can = usePermission()
  const canManageLicense = can({ license: ["resend", "revoke"] })

  if (canManageLicense) {
    return <CardFooter className="flex-wrap gap-2">{children}</CardFooter>
  }
}
