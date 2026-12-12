import type { JSX, ReactNode } from "react"

import { CLI_VARIABLE } from "@saasyland/stack/cli"
import { useSuspenseQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { LICENSE_STATUS, type LicenseTier } from "~/src/modules/license/license.constants"
import type { License } from "~/src/modules/license/license.types"
import { higherTiers } from "~/src/modules/license/license.upgrades"
import { licenseSetupQuery } from "~/src/modules/license/use-cases/get-current-license"

import { useEmailVerification } from "~/src/hooks/use-email-verification"
import { useLicenseKey } from "~/src/hooks/use-license-key"

import { CLI_KEY_LINES, SCAFFOLD_DIR } from "~/src/data/cli"
import { LICENSE_OFFER_ID } from "~/src/data/license"
import { REFUND_TERMS } from "~/src/data/refunds"

import { AnchorButton, LinkButton } from "~/src/presentation/components/shadcn/button"
import { Card, CardContent, CardHeader, CardTitle } from "~/src/presentation/components/shadcn/card"
import { Spinner } from "~/src/presentation/components/shadcn/spinner"

import { ADDRESS_TAGS } from "~/src/presentation/components/custom/address-tags"
import { CommandLine } from "~/src/presentation/components/custom/app/command-line"
import { LicenseKeyDelayed } from "~/src/presentation/components/custom/app/license-key-delayed"
import { ReplaceLicenseKeyButton } from "~/src/presentation/components/custom/app/replace-license-key-button"
import { SupportAddress } from "~/src/presentation/components/custom/support-address"

import { CONTACT_EMAIL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const LINK_CLASSNAME = "underline underline-offset-4 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"

const CHANGE_TIER_TAGS = {
  email: CONTACT_EMAIL,
  mail: (chunks: ReactNode) => (
    <a className={LINK_CLASSNAME} href={`mailto:${CONTACT_EMAIL}`}>
      {chunks}
    </a>
  ),
}

const CI_TAGS = {
  code: (chunks: ReactNode) => <code className="font-mono text-foreground">{chunks}</code>,
  variable: CLI_VARIABLE.LICENSE_KEY,
}

const AGREEMENT_TAGS = {
  licence: (chunks: ReactNode) => (
    <Link className={LINK_CLASSNAME} to={ROUTES.LICENCE}>
      {chunks}
    </Link>
  ),
}

const COMMAND_TAGS = {
  days: REFUND_TERMS.WITHDRAWAL_DAYS,
  dir: SCAFFOLD_DIR,
  refunds: (chunks: ReactNode) => (
    <Link className={LINK_CLASSNAME} to={ROUTES.REFUNDS}>
      {chunks}
    </Link>
  ),
}

const InactiveLicense = ({
  status,
}: Readonly<{ status: Exclude<License["select"]["status"], typeof LICENSE_STATUS.ACTIVE> }>): JSX.Element => {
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

const LicenseKey = (): JSX.Element => {
  const t = useTranslations()

  const { isDelayed, isRefetching, key, retry } = useLicenseKey()
  const { unconfirmedEmail } = useEmailVerification()

  return (
    <div className="space-y-2">
      <p className="text-sm font-medium">{t("pages.license.issued")}</p>
      {unconfirmedEmail !== undefined && (
        <p className="rounded-lg border border-dashed border-border px-4 py-3 text-sm text-pretty text-muted-foreground">
          {t.rich("pages.license.keyAwaitsConfirmation", { ...ADDRESS_TAGS, email: unconfirmedEmail })}
        </p>
      )}
      {unconfirmedEmail === undefined && isDelayed && <LicenseKeyDelayed isRefetching={isRefetching} onRetry={retry} />}
      {unconfirmedEmail === undefined && !isDelayed && typeof key !== "string" && (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Spinner />
          {t("pages.license.pending")}
        </p>
      )}
      {unconfirmedEmail === undefined && typeof key === "string" && (
        <CommandLine copyLabel={t("pages.license.copy.key")} isCommand={false} value={key} />
      )}
      {unconfirmedEmail === undefined && typeof key === "string" && <ReplaceLicenseKeyButton />}
    </div>
  )
}

const KeyCommands = (): JSX.Element => {
  const t = useTranslations()

  return (
    <>
      <p className="text-sm text-muted-foreground">{t("pages.license.usage")}</p>
      <dl className="flex flex-col gap-4">
        {CLI_KEY_LINES.map(({ command, id }) => (
          <div className="space-y-1.5" key={id}>
            <dt>
              <CommandLine copyLabel={t("pages.license.copy.command", { command })} isCommand value={command} />
            </dt>
            <dd className="text-sm text-pretty text-muted-foreground">{t.rich(`pages.license.commands.${id}`, COMMAND_TAGS)}</dd>
          </div>
        ))}
      </dl>
      <p className="text-sm text-muted-foreground">{t.rich("pages.license.ci", CI_TAGS)}</p>
    </>
  )
}

const TierChanges = ({ tier }: Readonly<{ tier: LicenseTier }>): JSX.Element => {
  const t = useTranslations()

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-spec text-muted-foreground">
      {higherTiers(tier).map((higher) => (
        <Link className={LINK_CLASSNAME} key={higher} search={{ tier: higher }} to={ROUTES.APP.LICENSE}>
          {t("pages.license.upgrade.link", { tier: t(`components.custom.pricing.tiers.${higher}.name`) })}
        </Link>
      ))}
      <p>{t.rich("pages.license.changeTier", CHANGE_TIER_TAGS)}</p>
    </div>
  )
}

export const LicenseCard = (): JSX.Element | undefined => {
  const t = useTranslations()

  const { license } = useSuspenseQuery(licenseSetupQuery).data

  if (license === undefined) {
    return
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{t(`components.custom.pricing.tiers.${license.tier}.name`)}</h2>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {license.status !== LICENSE_STATUS.ACTIVE && <InactiveLicense status={license.status} />}
        {license.status === LICENSE_STATUS.ACTIVE && <LicenseKey />}
        {license.status === LICENSE_STATUS.ACTIVE && <KeyCommands />}
        <p className="text-spec leading-relaxed text-muted-foreground">{t.rich("pages.license.agreement", AGREEMENT_TAGS)}</p>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          <LinkButton size="sm" to={ROUTES.APP.BILLING} variant="outline">
            {t("pages.license.manage")}
          </LinkButton>
          {license.status === LICENSE_STATUS.ACTIVE && <TierChanges tier={license.tier} />}
        </div>
      </CardContent>
    </Card>
  )
}
