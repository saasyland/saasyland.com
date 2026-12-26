import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import type { LICENSE_STATUS } from "~/src/modules/license/license.constants"
import type { License } from "~/src/modules/license/license.types"

import { AnchorButton } from "~/src/presentation/components/shadcn/button/anchor-button"

import { LICENSE_OFFER_ID } from "~/src/presentation/components/custom/app/license/license-offer"
import { SupportAddress } from "~/src/presentation/components/custom/app/support-address"

import { CONTACT_EMAIL } from "~/src/presentation/branding"

interface LicenseCardInactiveProps {
  readonly status: Exclude<License["select"]["status"], typeof LICENSE_STATUS.ACTIVE>
}

export const LicenseCardInactive = ({ status }: LicenseCardInactiveProps): JSX.Element => {
  const t = useTranslations("pages.license")

  return (
    <div className="flex flex-col items-start gap-4">
      <p className="text-sm text-destructive">{t(status)}</p>
      <div className="flex flex-wrap items-center gap-3">
        <AnchorButton href={`#${LICENSE_OFFER_ID}`} size="sm">
          {t("inactive.buyAgain")}
        </AnchorButton>
        <AnchorButton href={`mailto:${CONTACT_EMAIL}`} size="sm" variant="outline">
          {t("inactive.support")}
        </AnchorButton>
        <SupportAddress />
      </div>
    </div>
  )
}
