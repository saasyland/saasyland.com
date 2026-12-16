import { type JSX, type ReactNode, useId, useState } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { CircleCheck } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { LICENSE_STATUS } from "~/src/modules/license/license.constants"
import { licenseSetupQuery } from "~/src/modules/license/use-cases/get-current-license"

import { useEmailVerification } from "~/src/hooks/use-email-verification"
import { useLicenseKey } from "~/src/hooks/use-license-key"

import { CLI_COMMAND, CLI_SETUP_LINES } from "~/src/data/cli"
import { LICENSE_SETUP_ID } from "~/src/data/license"
import { REFUND_TERMS } from "~/src/data/refunds"

import { cn } from "~/src/lib/cn"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "~/src/presentation/components/shadcn/card"
import { Progress, ProgressLabel } from "~/src/presentation/components/shadcn/progress"
import { Spinner } from "~/src/presentation/components/shadcn/spinner"

import { ADDRESS_TAGS } from "~/src/presentation/components/custom/address-tags"
import { CommandLine } from "~/src/presentation/components/custom/app/command-line"
import { LicenseKeyDelayed } from "~/src/presentation/components/custom/app/license-key-delayed"

import { ROUTES } from "~/src/routes"

const STEP_NUMBER_BASE = 1

const REFUND_TAGS = {
  days: REFUND_TERMS.WITHDRAWAL_DAYS,
  refunds: (chunks: ReactNode) => (
    <Link
      className="underline underline-offset-4 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
      to={ROUTES.REFUNDS}
    >
      {chunks}
    </Link>
  ),
}

interface StepProps {
  readonly children?: ReactNode
  readonly done: boolean
  readonly number?: number
  readonly title: string
}

const Step = ({ children, done, number, title }: StepProps): JSX.Element => {
  const t = useTranslations("pages.license.setup")

  return (
    <li className="flex gap-4 py-4 last:pb-0">
      <span
        aria-hidden
        className={cn("flex size-6 shrink-0 items-center justify-center rounded-full text-label tabular-nums", {
          "border border-border text-muted-foreground": !done,
          "text-ring": done,
        })}
      >
        {done && <CircleCheck className="size-6" strokeWidth={1.75} />}
        {!done && number}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-2.5">
        <p className={cn("text-body-sm font-medium", { "text-foreground": !done, "text-muted-foreground": done })}>
          {title}
          <span className="sr-only">
            {" "}
            {done && t("done")}
            {!done && t("todo")}
          </span>
        </p>
        {children}
      </div>
    </li>
  )
}

const KeyToCopy = ({ onCopy }: Readonly<{ onCopy: () => void }>): JSX.Element => {
  const t = useTranslations()

  const { isDelayed, isRefetching, key, retry } = useLicenseKey()
  const { unconfirmedEmail } = useEmailVerification()

  if (unconfirmedEmail !== undefined) {
    return (
      <p className="text-body-sm text-pretty text-muted-foreground">
        {t.rich("pages.license.keyAwaitsConfirmation", { ...ADDRESS_TAGS, email: unconfirmedEmail })}
      </p>
    )
  }

  if (isDelayed) {
    return <LicenseKeyDelayed isRefetching={isRefetching} onRetry={retry} />
  }

  if (typeof key !== "string") {
    return (
      <p className="flex items-center gap-2 text-body-sm text-muted-foreground">
        <Spinner />
        {t("pages.license.setup.steps.key.pending")}
      </p>
    )
  }

  return <CommandLine copyLabel={t("pages.license.copy.key")} isCommand={false} onCopy={onCopy} value={key} />
}

export const GetStarted = ({ includesKey }: { readonly includesKey: boolean }): JSX.Element | undefined => {
  const t = useTranslations()
  const headingId = useId()
  const [hasCopiedKey, setHasCopiedKey] = useState(false)

  const { license } = useSuspenseQuery(licenseSetupQuery).data

  if (license?.status !== LICENSE_STATUS.ACTIVE) {
    return
  }

  const ran = { [CLI_COMMAND.ACTIVATE]: license.activatedAt !== null, [CLI_COMMAND.INIT]: license.deliveredAt !== null }
  const keyDone = hasCopiedKey || ran[CLI_COMMAND.ACTIVATE]
  const steps = [true, ...(includesKey ? [keyDone] : []), ...CLI_SETUP_LINES.map(({ id }) => ran[id])]
  const firstCommandNumber = includesKey ? STEP_NUMBER_BASE + 1 : STEP_NUMBER_BASE
  const done = steps.filter(Boolean).length

  return (
    <section aria-labelledby={headingId} className="scroll-mt-6" id={LICENSE_SETUP_ID}>
      <Card>
        <CardHeader>
          <CardTitle>
            <h2 id={headingId}>{t("pages.license.setup.title")}</h2>
          </CardTitle>
          <CardDescription>{t("pages.license.setup.description")}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <Progress className="max-w-md **:data-[slot=progress-indicator]:bg-ring" maxValue={steps.length} value={done}>
            <ProgressLabel className="text-spec font-normal text-muted-foreground">
              {t("pages.license.setup.progress", { done, total: steps.length })}
            </ProgressLabel>
          </Progress>
          <ol className="divide-y divide-border border-t border-border">
            <Step
              done
              title={t("pages.license.setup.steps.purchase", { tier: t(`components.custom.pricing.tiers.${license.tier}.name`) })}
            />
            {includesKey && (
              <Step done={keyDone} number={STEP_NUMBER_BASE} title={t("pages.license.setup.steps.key.title")}>
                <KeyToCopy
                  onCopy={() => {
                    setHasCopiedKey(true)
                  }}
                />
              </Step>
            )}
            {CLI_SETUP_LINES.map(({ command, id }, index) => (
              <Step done={ran[id]} key={id} number={firstCommandNumber + index} title={t(`pages.license.setup.steps.${id}.title`)}>
                <CommandLine copyLabel={t("pages.license.copy.command", { command })} isCommand value={command} />
                <p className="text-body-sm text-pretty text-muted-foreground">
                  {t.rich(`pages.license.setup.steps.${id}.body`, REFUND_TAGS)}
                </p>
              </Step>
            ))}
          </ol>
        </CardContent>
      </Card>
    </section>
  )
}
