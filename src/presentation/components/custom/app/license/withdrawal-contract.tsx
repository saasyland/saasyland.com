import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { useTranslations } from "use-intl/react"

import { REFUND_TERMS } from "~/src/modules/_core/constants/refund-terms"
import { refundEligibilityValues } from "~/src/modules/license/license.refunds"
import { withdrawalContractQuery } from "~/src/modules/withdrawal/use-cases/get-withdrawal-contract"

import { useFormat } from "~/src/hooks/intl/use-format"

import { Button } from "~/src/presentation/components/shadcn/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "~/src/presentation/components/shadcn/card"
import { Dialog, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "~/src/presentation/components/shadcn/dialog"

import { WithdrawalForm } from "~/src/presentation/components/custom/withdrawal/withdrawal-form"

export const WithdrawalContract = (): JSX.Element | undefined => {
  const t = useTranslations()
  const format = useFormat()

  const { contract } = useSuspenseQuery(withdrawalContractQuery).data

  if (contract) {
    const { date, ...use } = refundEligibilityValues(contract.eligibility)
    const description = t("pages.withdrawal.card.contract", {
      date: format.date({ value: contract.purchasedAt }),
      reference: contract.reference,
      tier: t(`components.custom.pricing.tiers.${contract.tier}.name`),
    })

    return (
      <Card>
        <CardHeader>
          <CardTitle>
            <h2>{t("pages.withdrawal.card.title")}</h2>
          </CardTitle>
          <CardDescription className="wrap-break-word">{description}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col items-start gap-4">
          <p className="text-sm text-pretty text-muted-foreground">
            {t(`pages.withdrawal.card.terms.${contract.eligibility.kind}`, {
              ...use,
              date: format.date({ value: date }),
              days: REFUND_TERMS.WITHDRAWAL_DAYS,
            })}
          </p>
          {contract.receivedAt && (
            <output className="block text-sm font-medium text-foreground">
              {t("pages.withdrawal.card.received", { submittedAt: format.date({ value: contract.receivedAt }) })}
            </output>
          )}
          <DialogTrigger>
            <Button size="sm" variant="outline">
              {t("pages.withdrawal.card.open")}
            </Button>
            <Dialog className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
              <DialogHeader>
                <DialogTitle>{t("pages.withdrawal.form.title")}</DialogTitle>
                <DialogDescription className="wrap-break-word">{description}</DialogDescription>
              </DialogHeader>
              <WithdrawalForm defaultValues={{ email: contract.email, name: contract.name, reference: contract.reference }} />
            </Dialog>
          </DialogTrigger>
        </CardContent>
      </Card>
    )
  }
}
