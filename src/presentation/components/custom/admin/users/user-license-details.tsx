import type { JSX, ReactNode } from "react"

import { useTranslations } from "use-intl/react"

import { LICENSE_ACTIVATION_LIMITS } from "~/src/modules/license/license.constants"
import { refundEligibilityValues } from "~/src/modules/license/license.refunds"
import type { License } from "~/src/modules/license/license.types"

import { USER_LICENSE_DETAILS } from "~/src/data/license"
import { REFUND_TERMS } from "~/src/data/refunds"

import { OpenedLessonName } from "~/src/presentation/components/custom/admin/courses/opened-lesson-name"
import { DetailRow } from "~/src/presentation/components/custom/admin/detail-row"
import { LicenseMachines } from "~/src/presentation/components/custom/admin/users/license-machines"

type UserLicenseDetail = (typeof USER_LICENSE_DETAILS)[number]

type LicenseView = NonNullable<License["userLicense"]>

export const UserLicenseDetails = ({ license }: { readonly license: LicenseView }): JSX.Element => {
  const t = useTranslations()

  const dateTime = (value: Date): string => t("dates.dateTime", { value })

  const firstTime = (value: License["select"]["activatedAt"]): string => {
    if (value === null) {
      return t("pages.admin.users.license.never")
    }

    return dateTime(value)
  }

  const consent = (value: License["select"]["withdrawalConsentAt"]): string => {
    if (value === null) {
      return t("pages.admin.users.license.consent.notRecorded")
    }

    return t("pages.admin.users.license.consent.given", { date: dateTime(value) })
  }

  const refundTerms = (refund: LicenseView["refund"]): string => {
    if (refund === undefined) {
      return t("pages.admin.users.license.refund.inactive")
    }

    const { date, ...use } = refundEligibilityValues(refund)

    return t(`pages.admin.users.license.refund.${refund.kind}`, { ...use, date: dateTime(date), days: REFUND_TERMS.WITHDRAWAL_DAYS })
  }

  const firstLesson = (): ReactNode => {
    if (license.lessonOpenedAt === null || license.openedLessonId === null) {
      return firstTime(license.lessonOpenedAt)
    }

    const lessonId = license.openedLessonId

    return (
      <span className="flex flex-col items-end gap-0.5">
        <span>{dateTime(license.lessonOpenedAt)}</span>
        <OpenedLessonName lessonId={lessonId} />
      </span>
    )
  }

  const values: Record<UserLicenseDetail, ReactNode> = {
    firstActivation: firstTime(license.activatedAt),
    firstDownload: firstTime(license.deliveredAt),
    firstLesson: firstLesson(),
    machineLimit: t("pages.admin.users.license.machines", { count: LICENSE_ACTIVATION_LIMITS[license.tier] }),
    purchasedAt: dateTime(license.purchaseCreatedAt),
    status: t(`pages.admin.users.license.status.${license.status}`),
    tier: t(`components.custom.pricing.tiers.${license.tier}.name`),
    withdrawalConsent: consent(license.withdrawalConsentAt),
  }

  return (
    <div className="flex flex-col gap-4">
      <dl className="divide-y divide-border text-sm">
        {USER_LICENSE_DETAILS.map((detail) => (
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
