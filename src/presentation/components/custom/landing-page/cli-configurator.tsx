import { Fragment, type JSX, useState } from "react"

import { CHOICE_GROUP, NONE, STACK_CHOICES, STACK_EXTRAS, STACK_MODULES, type Stack, stackArguments } from "@saasyland/stack"
import { Hourglass } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { CLI } from "~/src/modules/_core/constants/cli"
import { ELEMENT_IDS } from "~/src/modules/_core/constants/element-ids"
import type { Cli } from "~/src/modules/_core/types/cli"

import { resolveCliAnswers } from "~/src/lib/cli/cli"
import { keepCliExtras } from "~/src/lib/cli/cli-configurator"

import { IconSymbol } from "~/src/presentation/components/custom/icons/icon-symbol"
import { CliChoiceOptions } from "~/src/presentation/components/custom/landing-page/cli-choice-options"
import { CliChoiceRow } from "~/src/presentation/components/custom/landing-page/cli-choice-row"
import { CliCommandBlock } from "~/src/presentation/components/custom/landing-page/cli-command-block"
import { CliNextSteps } from "~/src/presentation/components/custom/landing-page/cli-next-steps"
import { CliRunOutput } from "~/src/presentation/components/custom/landing-page/cli-run-output"
import { INIT_COMMAND_TAGS } from "~/src/presentation/components/custom/landing-page/init-command-tags"
import { RunnerTabs } from "~/src/presentation/components/custom/landing-page/runner-tabs"

const GROUPS = [...new Set(STACK_CHOICES.map(({ group }) => group)), CHOICE_GROUP.EXTRAS]

const DEFAULT_STACK = resolveCliAnswers({ selection: {}, supported: CLI.TEMPLATE_SUPPORT.choices })

export const CliConfigurator = (): JSX.Element => {
  const t = useTranslations("pages.landing.cli")
  const [answers, setAnswers] = useState<Stack["partialAnswers"]>(DEFAULT_STACK)
  const [extras, setExtras] = useState<readonly (typeof STACK_EXTRAS)[number][]>([])
  const [runner, setRunner] = useState<Cli["packageManager"]>(CLI.DEFAULT_PACKAGE_MANAGER)

  const selection: Stack["partialAnswers"] = { ...answers, [CHOICE_GROUP.EXTRAS]: extras.map(({ id }) => id) }
  const lines = [`${runner.exec} ${CLI.RELEASE.SPEC} ${CLI.COMMAND.INIT} ${CLI.SCAFFOLD.DIR}`, ...stackArguments(selection)]
  const modules = [
    ...STACK_MODULES.filter((module) => !("choiceId" in module) || answers[module.choiceId] !== NONE).map((module) => module.id),
    ...extras.map((extra) => extra.module),
  ]

  const select = ({ choiceId, optionId }: { readonly choiceId: string; readonly optionId: string }): void => {
    const next = resolveCliAnswers({ selection: { ...answers, [choiceId]: optionId }, supported: CLI.TEMPLATE_SUPPORT.choices })
    setAnswers(next)
    setExtras(keepCliExtras({ answers: next, extras }))
  }

  return (
    <div className="overflow-hidden border-y border-border sm:rounded-lg sm:border-x">
      <div className="flex flex-wrap items-center gap-x-6 border-b border-border bg-card px-3 md:px-5">
        <RunnerTabs className="w-auto border-b-0 py-2" onRunnerChange={setRunner} runner={runner.id} />
        <p className="flex items-center gap-1.5 px-2.5 pb-2.5 text-spec text-muted-foreground md:ml-auto md:pb-0">
          <IconSymbol className="size-2.5 shrink-0" symbolId={ELEMENT_IDS.CLI_COMING_MARK}>
            <Hourglass />
          </IconSymbol>
          <span id={ELEMENT_IDS.CLI_COMING}>{t("coming")}</span>
        </p>
      </div>

      <div className="grid divide-y divide-border lg:grid-cols-[1.45fr_1fr] lg:divide-x lg:divide-y-0">
        <div className="divide-y divide-border md:grid md:grid-cols-[minmax(9.25rem,max-content)_1fr]">
          {GROUPS.map((group) => (
            <Fragment key={group}>
              <div className="bg-muted/25 px-4 py-2 text-label text-muted-foreground uppercase md:col-span-2 md:px-7">
                {t(`groups.${group}`)}
              </div>
              <dl className="divide-y divide-border md:col-span-2 md:grid md:grid-cols-subgrid">
                {STACK_CHOICES.filter((choice) => choice.group === group).map((choice) => (
                  <CliChoiceRow
                    choiceId={choice.id}
                    disallowEmptySelection
                    key={choice.id}
                    onSelectionChange={(keys) => {
                      for (const option of choice.options) {
                        if (keys.has(option.id)) {
                          select({ choiceId: choice.id, optionId: option.id })
                        }
                      }
                    }}
                    options={choice.options}
                    selectedKeys={choice.options.filter((option) => option.id === answers[choice.id]).map(({ id }) => id)}
                    selectionMode="single"
                  >
                    <CliChoiceOptions answers={selection} choiceId={choice.id} options={choice.options} />
                  </CliChoiceRow>
                ))}
                {group === CHOICE_GROUP.EXTRAS && (
                  <CliChoiceRow
                    choiceId={CHOICE_GROUP.EXTRAS}
                    onSelectionChange={(keys) => {
                      setExtras(keepCliExtras({ answers, extras: STACK_EXTRAS.filter((extra) => keys.has(extra.id)) }))
                    }}
                    options={STACK_EXTRAS}
                    selectedKeys={extras.map(({ id }) => id)}
                    selectionMode="multiple"
                  >
                    <CliChoiceOptions answers={selection} choiceId={CHOICE_GROUP.EXTRAS} options={STACK_EXTRAS} />
                  </CliChoiceRow>
                )}
              </dl>
            </Fragment>
          ))}
        </div>

        <div className="flex flex-col divide-y divide-border bg-card">
          <CliCommandBlock lines={lines} />
          <CliRunOutput modules={modules} />
          <CliNextSteps dev={runner.dev} />
        </div>
      </div>

      <div className="flex flex-col gap-2 border-t border-border bg-card px-4 py-4 text-body-sm text-pretty text-muted-foreground md:px-7">
        <p className="text-foreground">{t.rich("generates", { ...CLI.GENERATION_VALUES, ...INIT_COMMAND_TAGS })}</p>
        <p>{t("choicesLabel")}</p>
      </div>
    </div>
  )
}
