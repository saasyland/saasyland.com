import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { REFUND_TERMS } from "~/src/modules/_core/constants/refund-terms"
import type { Withdrawal } from "~/src/modules/withdrawal/withdrawal.types"

import { useFormat } from "~/src/hooks/intl/use-format"

const WITHDRAWAL_DETAILS = ["name", "email", "reference", "channel", "eligibility", "acknowledgement"] as const

export const UserWithdrawalStatement = ({ withdrawal }: { readonly withdrawal: Withdrawal["userRow"] }): JSX.Element => {
  const t = useTranslations()
  const format = useFormat()

  const acknowledgement = (sentAt: Withdrawal["userRow"]["acknowledgedAt"]): string => {
    if (sentAt) {
      return t("pages.admin.users.license.withdrawals.acknowledgement.sent", { date: format.date({ value: sentAt }) })
    }

    return t("pages.admin.users.license.withdrawals.acknowledgement.notSent")
  }

  const values: Record<(typeof WITHDRAWAL_DETAILS)[number], string> = {
    acknowledgement: acknowledgement(withdrawal.acknowledgedAt),
    channel: t(`pages.admin.users.license.withdrawals.channel.${withdrawal.channel}`),
    eligibility: t(`pages.admin.users.license.withdrawals.eligibility.${withdrawal.eligibility}`, {
      days: REFUND_TERMS.WITHDRAWAL_DAYS,
    }),
    email: withdrawal.email,
    name: withdrawal.name,
    reference: withdrawal.reference,
  }

  return (
    <li className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0">
      <p className="text-sm font-medium text-foreground">
        {t("pages.admin.users.license.withdrawals.received", { date: format.date({ value: withdrawal.createdAt }) })}
      </p>
      <dl className="flex flex-col gap-1.5 text-sm">
        {WITHDRAWAL_DETAILS.map((detail) => (
          <div className="flex flex-col gap-0.5" key={detail}>
            <dt className="text-muted-foreground">{t(`pages.admin.users.license.withdrawals.details.${detail}`)}</dt>
            <dd className="wrap-break-word text-foreground">{values[detail]}</dd>
          </div>
        ))}
      </dl>
    </li>
  )
}
