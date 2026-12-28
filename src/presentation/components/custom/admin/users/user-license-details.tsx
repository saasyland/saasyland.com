import type { JSX, ReactNode } from "react"

import { useTranslations } from "use-intl/react"

import { REFUND_TERMS } from "~/src/modules/_core/constants/refund-terms"
import { LICENSE } from "~/src/modules/license/license.constants"
import { refundEligibilityValues } from "~/src/modules/license/license.refunds"
import type { License } from "~/src/modules/license/license.types"

import { useFormat } from "~/src/hooks/intl/use-format"

import { OpenedLessonName } from "~/src/presentation/components/custom/admin/courses/opened-lesson-name"
import { DetailRow } from "~/src/presentation/components/custom/admin/detail-row"
import { LicenseMachines } from "~/src/presentation/components/custom/admin/users/license-machines"

export const UserLicenseDetails = ({ license }: { readonly license: NonNullable<License["userLicense"]> }): JSX.Element => {
  const t = useTranslations()
  const format = useFormat()

  const firstTime = (value: License["select"]["activatedAt"]): string => {
    if (value) {
      return format.date({ value })
    }

    return t("pages.admin.users.license.never")
  }

  const consent = (value: License["select"]["withdrawalConsentAt"]): string => {
    if (value) {
      return t("pages.admin.users.license.consent.given", { date: format.date({ value }) })
    }

    return t("pages.admin.users.license.consent.notRecorded")
  }

  const refundTerms = (refund: NonNullable<License["userLicense"]>["refund"]): string => {
    if (refund) {
      const { date, ...use } = refundEligibilityValues(refund)

      return t(`pages.admin.users.license.refund.${refund.kind}`, {
        ...use,
        date: format.date({ value: date }),
        days: REFUND_TERMS.WITHDRAWAL_DAYS,
      })
    }

    return t("pages.admin.users.license.refund.inactive")
  }

  const firstLesson = (): ReactNode => {
    if (license.lessonOpenedAt && license.openedLessonId) {
      return (
        <span className="flex flex-col items-end gap-0.5">
          <span>{format.date({ value: license.lessonOpenedAt })}</span>
          <OpenedLessonName lessonId={license.openedLessonId} />
        </span>
      )
    }

    return firstTime(license.lessonOpenedAt)
  }

  const values: Record<(typeof LICENSE.USER_DETAILS)[number], ReactNode> = {
    firstActivation: firstTime(license.activatedAt),
    firstDownload: firstTime(license.deliveredAt),
    firstLesson: firstLesson(),
    machineLimit: t("pages.admin.users.license.machines", { count: LICENSE.ACTIVATION_LIMITS[license.tier] }),
    purchasedAt: format.date({ value: license.purchaseCreatedAt }),
    status: t(`pages.admin.users.license.status.${license.status}`),
    tier: t(`components.custom.pricing.tiers.${license.tier}.name`),
    withdrawalConsent: consent(license.withdrawalConsentAt),
  }

  return (
    <div className="flex flex-col gap-4">
      <dl className="divide-y divide-border text-sm">
        {LICENSE.USER_DETAILS.map((detail) => (
          <DetailRow key={detail} term={t(`pages.admin.users.license.details.${detail}`)}>
            {values[detail]}
          </DetailRow>
        ))}
        <div className="flex flex-col gap-1 py-2.5">
          <dt className="text-muted-foreground">{t("pages.admin.users.license.details.refund")}</dt>
          <dd className="text-foreground">{refundTerms(license.refund)}</dd>
        </div>
      </dl>
      <LicenseMachines />
    </div>
  )
}
