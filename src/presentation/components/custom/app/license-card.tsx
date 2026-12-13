import { type JSX, type ReactNode, useState } from "react"

import { CLI_VARIABLE } from "@saasyland/stack/cli"
import { useSuspenseQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { Eye, EyeOff } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { LICENSE_STATUS } from "~/src/modules/license/license.constants"
import type { License } from "~/src/modules/license/license.types"
import { higherTiers } from "~/src/modules/license/license.upgrades"
import { licenseSetupQuery } from "~/src/modules/license/use-cases/get-current-license"

import { useEmailVerification } from "~/src/hooks/use-email-verification"
import { useLicenseKey } from "~/src/hooks/use-license-key"

import { CLI_KEY_LINES, CLI_SETUP_LINES, SCAFFOLD_DIR } from "~/src/data/cli"
import { LICENSE_OFFER_ID } from "~/src/data/license"
import { REFUND_TERMS } from "~/src/data/refunds"

import { AnchorButton, LinkButton } from "~/src/presentation/components/shadcn/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "~/src/presentation/components/shadcn/card"
import { Spinner } from "~/src/presentation/components/shadcn/spinner"
import { Toggle } from "~/src/presentation/components/shadcn/toggle"

import { ActivationLimit } from "~/src/presentation/components/custom/activation-limit"
import { ADDRESS_TAGS } from "~/src/presentation/components/custom/address-tags"
import { CommandLine } from "~/src/presentation/components/custom/app/command-line"
import { LicenseKeyDelayed } from "~/src/presentation/components/custom/app/license-key-delayed"
import { ReplaceLicenseKeyButton } from "~/src/presentation/components/custom/app/replace-license-key-button"
import { CopyButton } from "~/src/presentation/components/custom/copy-button"
import { SupportAddress } from "~/src/presentation/components/custom/support-address"

import { CONTACT_EMAIL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const LINK_CLASSNAME = "underline underline-offset-4 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"

const MASKED_KEY_CHARACTER = /[^-](?=.{4})/gu

const KEY_MASK = "•"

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

const SETUP_COMMANDS: ReadonlySet<string> = new Set(CLI_SETUP_LINES.map(({ id }) => id))

const REFERENCE_LINES = CLI_KEY_LINES.filter(({ id }) => !SETUP_COMMANDS.has(id))

const maskKey = (key: string): string => key.replaceAll(MASKED_KEY_CHARACTER, KEY_MASK)

const KeyField = ({ value }: { readonly value: string }): JSX.Element => {
  const t = useTranslations("pages.license")
  const [isRevealed, setRevealed] = useState(false)

  return (
    <div className="flex min-w-0 items-center gap-1 rounded-md border border-border bg-muted/40 py-1.5 pr-1.5 pl-3">
      <code aria-label={t("issued")} className="min-w-0 flex-1 overflow-x-auto font-mono text-sm whitespace-nowrap text-foreground">
        {isRevealed ? value : maskKey(value)}
      </code>
      <Toggle aria-label={t("reveal")} isSelected={isRevealed} onChange={setRevealed} size="sm">
        {isRevealed && <EyeOff aria-hidden />}
        {!isRevealed && <Eye aria-hidden />}
      </Toggle>
      <CopyButton copiedLabel={t("copy.copied")} copyLabel={t("copy.key")} value={value} />
    </div>
  )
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

const IssuedKey = (): JSX.Element => {
  const t = useTranslations()

  const { isDelayed, isRefetching, key, retry } = useLicenseKey()
  const { unconfirmedEmail } = useEmailVerification()

  if (unconfirmedEmail !== undefined) {
    return (
      <p className="rounded-lg border border-dashed border-border px-4 py-3 text-sm text-pretty text-muted-foreground">
        {t.rich("pages.license.keyAwaitsConfirmation", { ...ADDRESS_TAGS, email: unconfirmedEmail })}
      </p>
    )
  }

  if (isDelayed) {
    return <LicenseKeyDelayed isRefetching={isRefetching} onRetry={retry} />
  }

  if (typeof key !== "string") {
    return (
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <Spinner />
        {t("pages.license.pending")}
      </p>
    )
  }

  return (
    <div className="flex flex-col items-start gap-3">
      <div className="w-full">
        <KeyField value={key} />
      </div>
      <ReplaceLicenseKeyButton />
    </div>
  )
}

export const LicenseCard = (): JSX.Element | undefined => {
  const t = useTranslations("pages.license")

  const { license } = useSuspenseQuery(licenseSetupQuery).data

  if (license === undefined) {
    return
  }

  return (
    <Card className="lg:col-span-2">
      <CardHeader>
        <CardTitle>
          <h2>{t("issued")}</h2>
        </CardTitle>
        <CardDescription>{t("usage")}</CardDescription>
      </CardHeader>
      <CardContent>
        {license.status !== LICENSE_STATUS.ACTIVE && <InactiveLicense status={license.status} />}
        {license.status === LICENSE_STATUS.ACTIVE && <IssuedKey />}
      </CardContent>
    </Card>
  )
}

export const LicenseDetails = (): JSX.Element | undefined => {
  const t = useTranslations()

  const { license } = useSuspenseQuery(licenseSetupQuery).data

  if (license === undefined) {
    return
  }

  return (
    <Card className="lg:col-span-1">
      <CardHeader>
        <CardTitle>
          <h2>{t("pages.license.details.title")}</h2>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-body-sm">
          <dt className="text-muted-foreground">{t("pages.license.details.tier")}</dt>
          <dd className="text-right font-medium text-foreground">{t(`components.custom.pricing.tiers.${license.tier}.name`)}</dd>
          <dt className="text-muted-foreground">{t("pages.license.details.limit")}</dt>
          <dd className="text-right text-foreground">
            <ActivationLimit tier={license.tier} />
          </dd>
        </dl>
      </CardContent>
      <CardFooter className="flex-col items-start gap-3">
        <LinkButton size="sm" to={ROUTES.APP.BILLING} variant="outline">
          {t("pages.license.manage")}
        </LinkButton>
        {license.status === LICENSE_STATUS.ACTIVE && (
          <div className="flex flex-col gap-1.5 text-spec text-muted-foreground">
            {higherTiers(license.tier).map((higher) => (
              <Link className={LINK_CLASSNAME} key={higher} search={{ tier: higher }} to={ROUTES.APP.LICENSE}>
                {t("pages.license.upgrade.link", { tier: t(`components.custom.pricing.tiers.${higher}.name`) })}
              </Link>
            ))}
            <p className="text-pretty">{t.rich("pages.license.changeTier", CHANGE_TIER_TAGS)}</p>
          </div>
        )}
      </CardFooter>
    </Card>
  )
}

export const LicenseCommands = (): JSX.Element | undefined => {
  const t = useTranslations()

  const { license } = useSuspenseQuery(licenseSetupQuery).data

  if (license?.status !== LICENSE_STATUS.ACTIVE) {
    return
  }

  return (
    <Card className="lg:col-span-3">
      <CardHeader>
        <CardTitle>
          <h2>{t("pages.license.commandsTitle")}</h2>
        </CardTitle>
        <CardDescription>{t.rich("pages.license.ci", CI_TAGS)}</CardDescription>
      </CardHeader>
      <CardContent>
        <dl className="grid gap-4 md:grid-cols-2">
          {REFERENCE_LINES.map(({ command, id }) => (
            <div className="flex min-w-0 flex-col gap-1.5" key={id}>
              <dt>
                <CommandLine copyLabel={t("pages.license.copy.command", { command })} isCommand value={command} />
              </dt>
              <dd className="text-sm text-pretty text-muted-foreground">{t.rich(`pages.license.commands.${id}`, COMMAND_TAGS)}</dd>
            </div>
          ))}
        </dl>
      </CardContent>
      <CardFooter>
        <p className="text-spec leading-relaxed text-muted-foreground">{t.rich("pages.license.agreement", AGREEMENT_TAGS)}</p>
      </CardFooter>
    </Card>
  )
}
