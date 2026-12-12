import { type JSX, Suspense } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { useTranslations } from "use-intl/react"

import type { LicenseTier } from "~/src/modules/license/license.constants"
import { licenseActivationsQuery } from "~/src/modules/license/use-cases/get-current-license-activations"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "~/src/presentation/components/shadcn/card"

import { DeactivateActivationButton } from "~/src/presentation/components/custom/app/deactivate-activation-button"
import { LicenseActivationsPending } from "~/src/presentation/components/custom/app/license-pending"

interface LicenseActivationsProps {
  readonly polarLicenseKeyId: string
  readonly tier: LicenseTier
}

const ActivationsUnavailable = ({ limit }: Readonly<{ limit: number }>): JSX.Element => {
  const t = useTranslations("pages.license.activations.unavailable")

  return (
    <div className="rounded-lg border border-amber-500/25 bg-amber-500/10 p-3 text-sm" role="status">
      <p className="font-medium text-foreground">{t("title")}</p>
      <p className="mt-1 text-muted-foreground">{t("description", { limit })}</p>
    </div>
  )
}

const ActivationsCard = (issued: LicenseActivationsProps): JSX.Element => {
  const t = useTranslations()

  const machines = useSuspenseQuery(licenseActivationsQuery(issued)).data
  const { activations, limitActivations } = machines
  const isListed = !("unavailable" in machines)

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{t("pages.license.activations.title")}</h2>
        </CardTitle>
        <CardDescription>{t("pages.license.activations.description")}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {"unavailable" in machines && <ActivationsUnavailable limit={machines.limitActivations} />}
        {isListed && (
          <p className="text-spec text-muted-foreground">
            {limitActivations === null && t("pages.license.activations.unlimited", { used: activations.length })}
            {limitActivations !== null && t("pages.license.activations.count", { limit: limitActivations, used: activations.length })}
          </p>
        )}
        {isListed && activations.length === 0 && <p className="text-sm text-muted-foreground">{t("pages.license.activations.none")}</p>}
        <ul className="flex flex-col divide-y divide-border empty:hidden">
          {activations.map((activation) => (
            <li className="flex flex-wrap items-center justify-between gap-4 py-3 first:pt-0 last:pb-0" key={activation.id}>
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="text-sm font-medium wrap-anywhere text-foreground">{activation.label}</span>
                <span className="text-spec text-muted-foreground">
                  {t("pages.license.activations.activated", { date: t("auth.dates.dateTime", { value: new Date(activation.created_at) }) })}
                </span>
              </span>
              <DeactivateActivationButton activationId={activation.id} machine={activation.label} {...issued} />
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}

export const LicenseActivations = (issued: LicenseActivationsProps): JSX.Element => (
  <Suspense fallback={<LicenseActivationsPending />}>
    <ActivationsCard {...issued} />
  </Suspense>
)
