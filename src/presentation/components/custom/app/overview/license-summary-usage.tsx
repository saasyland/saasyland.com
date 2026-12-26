import { type JSX, Suspense } from "react"

import { useTranslations } from "use-intl/react"

import { LICENSE_STATUS } from "~/src/modules/license/license.constants"
import { hasIssuedKey } from "~/src/modules/license/license.summary"
import type { License } from "~/src/modules/license/license.types"

import { MachineUsage } from "~/src/presentation/components/custom/app/overview/machine-usage"
import { MachineUsagePending } from "~/src/presentation/components/custom/app/overview/machine-usage-pending"

interface LicenseSummaryUsageProps {
  readonly license: Pick<License["select"], "polarLicenseKeyId" | "status" | "tier">
}

export const LicenseSummaryUsage = ({ license }: LicenseSummaryUsageProps): JSX.Element => {
  const t = useTranslations("pages.license")

  if (license.status !== LICENSE_STATUS.ACTIVE) {
    return <p className="text-body-sm text-pretty text-muted-foreground">{t(license.status)}</p>
  }

  if (hasIssuedKey(license)) {
    return (
      <Suspense fallback={<MachineUsagePending />}>
        <MachineUsage polarLicenseKeyId={license.polarLicenseKeyId} tier={license.tier} />
      </Suspense>
    )
  }

  return <p className="text-body-sm text-pretty text-muted-foreground">{t("pending")}</p>
}
