import { type JSX, type ReactNode, useId, useState } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { LICENSE_STATUS } from "~/src/modules/license/license.constants"
import { licenseSetupQuery } from "~/src/modules/license/use-cases/get-current-license"

import { CLI_COMMAND, CLI_SETUP_LINES } from "~/src/data/cli"
import { REFUND_TERMS } from "~/src/data/refunds"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "~/src/presentation/components/shadcn/card"
import { Progress, ProgressLabel } from "~/src/presentation/components/shadcn/progress"

import { CommandLine } from "~/src/presentation/components/custom/app/command-line"
import { GetStartedKey } from "~/src/presentation/components/custom/app/get-started-key"
import { GetStartedStep } from "~/src/presentation/components/custom/app/get-started-step"
import { INLINE_LINK_CLASS } from "~/src/presentation/components/custom/link-styles"

import { ROUTES } from "~/src/routes"

export const LICENSE_SETUP_ID = "license-setup"

const STEP_NUMBER_BASE = 1

const REFUND_TAGS = {
  days: REFUND_TERMS.WITHDRAWAL_DAYS,

  refunds: (chunks: ReactNode) => (
    <Link className={INLINE_LINK_CLASS} to={ROUTES.REFUNDS}>
      {chunks}
    </Link>
  ),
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
            <GetStartedStep
              done
              title={t("pages.license.setup.steps.purchase", { tier: t(`components.custom.pricing.tiers.${license.tier}.name`) })}
            />
            {includesKey && (
              <GetStartedStep done={keyDone} number={STEP_NUMBER_BASE} title={t("pages.license.setup.steps.key.title")}>
                <GetStartedKey
                  onCopy={() => {
                    setHasCopiedKey(true)
                  }}
                />
              </GetStartedStep>
            )}
            {CLI_SETUP_LINES.map(({ command, id }, index) => (
              <GetStartedStep
                done={ran[id]}
                key={id}
                number={firstCommandNumber + index}
                title={t(`pages.license.setup.steps.${id}.title`)}
              >
                <CommandLine isCommand value={command} />
                <p className="text-body-sm text-pretty text-muted-foreground">
                  {t.rich(`pages.license.setup.steps.${id}.body`, REFUND_TAGS)}
                </p>
              </GetStartedStep>
            ))}
          </ol>
        </CardContent>
      </Card>
    </section>
  )
}
