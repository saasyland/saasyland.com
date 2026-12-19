import { type JSX, Suspense } from "react"

import { type QueryClient, noop, useSuspenseQuery } from "@tanstack/react-query"
import { KeyRound } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { LICENSE_STATUS, type LicenseTier } from "~/src/modules/license/license.constants"
import type { License } from "~/src/modules/license/license.types"
import { currentLicenseQuery } from "~/src/modules/license/use-cases/get-current-license"
import { licenseActivationsQuery } from "~/src/modules/license/use-cases/get-current-license-activations"

import { MARKETING_SECTION_IDS } from "~/src/data/navigation.constants"

import { Badge, type BadgeVariant } from "~/src/presentation/components/shadcn/badge"
import { LinkButton } from "~/src/presentation/components/shadcn/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "~/src/presentation/components/shadcn/card"
import { Progress, ProgressLabel, ProgressValue } from "~/src/presentation/components/shadcn/progress"

import { MachineUsagePending } from "~/src/presentation/components/custom/app/machine-usage-pending"

import { ROUTES } from "~/src/routes"

type IssuedLicense = Pick<License["select"], "polarLicenseKeyId" | "status"> & { readonly polarLicenseKeyId: string }

const PENDING_KEY = "pending"

type SummaryStatus = License["select"]["status"] | typeof PENDING_KEY

export const hasIssuedKey = <Licence extends Pick<License["select"], "polarLicenseKeyId" | "status">>(
  license: Licence | undefined,
): license is Licence & IssuedLicense => license?.status === LICENSE_STATUS.ACTIVE && typeof license.polarLicenseKeyId === "string"

const summaryStatus = (license: Pick<License["select"], "polarLicenseKeyId" | "status">): SummaryStatus => {
  if (license.status !== LICENSE_STATUS.ACTIVE) {
    return license.status
  }

  return hasIssuedKey(license) ? LICENSE_STATUS.ACTIVE : PENDING_KEY
}

const STATUS_BADGES: Record<SummaryStatus, BadgeVariant> = {
  [LICENSE_STATUS.ACTIVE]: "accent",
  [LICENSE_STATUS.REFUNDED]: "destructive",
  [LICENSE_STATUS.REVOKED]: "destructive",
  [PENDING_KEY]: "warning",
}

export const loadLicenseSummary = async ({ queryClient }: { readonly queryClient: QueryClient }): Promise<void> => {
  const { license } = await queryClient.query({ ...currentLicenseQuery, staleTime: "static" })
  if (hasIssuedKey(license)) {
    void queryClient.query({ ...licenseActivationsQuery(license), staleTime: "static" }).catch(noop)
  }
}

const MachineUsage = ({ polarLicenseKeyId, tier }: { readonly polarLicenseKeyId: string; readonly tier: LicenseTier }): JSX.Element => {
  const t = useTranslations("pages.license.summary")

  const machines = useSuspenseQuery(licenseActivationsQuery({ polarLicenseKeyId, tier })).data

  if ("unavailable" in machines) {
    return <p className="text-body-sm text-pretty text-muted-foreground">{t("machinesUnavailable")}</p>
  }

  const used = machines.activations.length
  const limit = machines.limitActivations

  if (limit === null) {
    return <p className="text-body-sm text-muted-foreground">{t("machinesUnlimited", { used })}</p>
  }

  return (
    <Progress className="gap-2 **:data-[slot=progress-indicator]:bg-ring" maxValue={limit} value={used}>
      <ProgressLabel className="text-body-sm font-normal text-muted-foreground">{t("machines")}</ProgressLabel>
      <ProgressValue className="text-body-sm text-foreground">{() => t("machinesUsed", { limit, used })}</ProgressValue>
    </Progress>
  )
}

const NoLicense = (): JSX.Element => {
  const t = useTranslations("pages.license.summary")

  return (
    <Card className="lg:col-span-3">
      <CardContent className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
        <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-border bg-muted/60">
          <KeyRound className="size-5 text-muted-foreground" strokeWidth={1.5} />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h2 className="text-body font-medium text-foreground">{t("none.title")}</h2>
          <p className="text-body-sm text-pretty text-muted-foreground">{t("none.description")}</p>
        </div>
        <LinkButton hash={MARKETING_SECTION_IDS.PRICING} size="sm" to={ROUTES.HOME}>
          {t("none.action")}
        </LinkButton>
      </CardContent>
    </Card>
  )
}

export const LicenseSummary = (): JSX.Element => {
  const t = useTranslations()

  const { license } = useSuspenseQuery(currentLicenseQuery).data

  if (license === undefined) {
    return <NoLicense />
  }

  const status = summaryStatus(license)

  return (
    <Card className="lg:col-span-1">
      <CardHeader>
        <CardTitle>
          <h2>{t("pages.license.summary.title")}</h2>
        </CardTitle>
        <CardDescription>{t(`components.custom.pricing.tiers.${license.tier}.name`)}</CardDescription>
        <CardAction>
          <Badge variant={STATUS_BADGES[status]}>{t(`pages.license.statusCard.${status}`)}</Badge>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col justify-end gap-3">
        {hasIssuedKey(license) && (
          <Suspense fallback={<MachineUsagePending />}>
            <MachineUsage polarLicenseKeyId={license.polarLicenseKeyId} tier={license.tier} />
          </Suspense>
        )}
        {status === PENDING_KEY && <p className="text-body-sm text-pretty text-muted-foreground">{t("pages.license.pending")}</p>}
        {license.status !== LICENSE_STATUS.ACTIVE && (
          <p className="text-body-sm text-pretty text-muted-foreground">{t(`pages.license.${license.status}`)}</p>
        )}
      </CardContent>
      <CardFooter>
        <LinkButton size="sm" to={ROUTES.APP.LICENSE} variant="outline">
          {t("pages.license.statusCard.action")}
        </LinkButton>
      </CardFooter>
    </Card>
  )
}
