import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"

import { hasIssuedKey } from "~/src/modules/license/license.summary"
import { currentLicenseQuery } from "~/src/modules/license/use-cases/get-current-license"

import type { Activation } from "~/src/presentation/components/custom/app/license/activation-columns"
import { DeactivateActivationButton } from "~/src/presentation/components/custom/app/license/deactivate-activation-button"

export const LicenseActivationActions = ({ activation }: { readonly activation: Activation }): JSX.Element | undefined => {
  const { license } = useSuspenseQuery(currentLicenseQuery).data

  if (hasIssuedKey(license)) {
    return (
      <div className="flex justify-end">
        <DeactivateActivationButton
          activationId={activation.id}
          machine={activation.label}
          polarLicenseKeyId={license.polarLicenseKeyId}
          tier={license.tier}
        />
      </div>
    )
  }
}
