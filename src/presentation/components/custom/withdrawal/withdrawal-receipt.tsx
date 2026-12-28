import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { REFUND_TERMS } from "~/src/modules/_core/constants/refund-terms"
import type { Withdrawal } from "~/src/modules/withdrawal/withdrawal.types"

import { useFormat } from "~/src/hooks/intl/use-format"

import { focusElement } from "~/src/lib/browser/focus-element"

const RECEIPT_DETAILS = ["name", "reference", "email"] as const

export const WithdrawalReceipt = ({ receipt }: { readonly receipt: Withdrawal["receipt"] }): JSX.Element => {
  const t = useTranslations()
  const format = useFormat()

  const { acknowledged, email } = receipt

  return (
    <div className="flex flex-col gap-4">
      <h3 className="text-lg font-medium text-foreground outline-none" ref={focusElement} tabIndex={-1}>
        {t("pages.withdrawal.receipt.title")}
      </h3>
      <p className="text-sm text-foreground">
        {t("pages.withdrawal.receipt.submittedAt", { submittedAt: format.date({ value: receipt.submittedAt }) })}
      </p>
      <div className="flex flex-col gap-3 rounded-lg border border-border bg-muted/40 p-4">
        <p className="text-sm font-medium text-foreground">{t("pages.withdrawal.receipt.content")}</p>
        <p className="text-sm text-foreground">{t("pages.withdrawal.form.statement")}</p>
        <dl className="flex flex-col gap-2 text-sm">
          {RECEIPT_DETAILS.map((detail) => (
            <div className="flex flex-col gap-0.5 sm:flex-row sm:gap-3" key={detail}>
              <dt className="text-muted-foreground sm:w-48 sm:shrink-0">{t(`pages.withdrawal.receipt.details.${detail}`)}</dt>
              <dd className="font-medium wrap-break-word text-foreground">{receipt[detail]}</dd>
            </div>
          ))}
        </dl>
      </div>
      <p className="text-sm text-muted-foreground">
        {acknowledged ? t("pages.withdrawal.receipt.acknowledged", { email }) : t("pages.withdrawal.receipt.unacknowledged", { email })}
      </p>
      <p className="text-sm text-muted-foreground">{t("pages.withdrawal.receipt.next", { days: REFUND_TERMS.REIMBURSEMENT_DAYS })}</p>
    </div>
  )
}
