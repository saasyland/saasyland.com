import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"

import { currentLicenseQuery } from "~/src/modules/license/use-cases/get-current-license"

import { hasIssuedKey } from "~/src/lib/license-summary"

import type { Activation } from "~/src/presentation/components/custom/app/activation-columns"
import { DeactivateActivationButton } from "~/src/presentation/components/custom/app/deactivate-activation-button"

export const LicenseActivationActions = ({ row }: { readonly row: Activation }): JSX.Element | undefined => {
  const { license } = useSuspenseQuery(currentLicenseQuery).data

  if (hasIssuedKey(license)) {
    return (
      <div className="flex justify-end">
        <DeactivateActivationButton
          activationId={row.id}
          machine={row.label}
          polarLicenseKeyId={license.polarLicenseKeyId}
          tier={license.tier}
        />
      </div>
    )
  }
}
