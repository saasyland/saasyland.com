import { Fragment, type JSX, type ReactNode, useEffect, useId, useState } from "react"

import {
  CHOICE,
  CHOICE_GROUP,
  NONE,
  STACK_CHOICES,
  STACK_EXTRAS,
  STACK_MODULES,
  type Stack,
  isOptionAvailable,
  isOptionVisible,
  optionCoverage,
  stackArguments,
} from "@saasyland/stack"
import { Hourglass } from "lucide-react"
import { AnimatePresence, animate, useMotionValue, useTransform } from "motion/react"
import * as m from "motion/react-m"
import type { ToggleButtonGroupProps } from "react-aria-components"
import { useTranslations } from "use-intl/react"

import { EXP, EXP_FAST } from "~/src/integrations/motion/motion.constants"

import { useStackNames } from "~/src/hooks/use-stack-names"

import {
  CLI_GENERATION_VALUES,
  CLI_TEMPLATE_SUPPORT,
  PACKAGE_MANAGERS,
  SCAFFOLD_CHANGE_DIRECTORY,
  SCAFFOLD_DEV_URL,
  SCAFFOLD_TARGET,
} from "~/src/data/cli"
import { TEXT_SEPARATOR } from "~/src/presentation/theme/typography"

import { cliArrivingWith, resolveCliAnswers } from "~/src/lib/cli"
import { cn } from "~/src/lib/cn"

import { ToggleGroup, ToggleGroupItem } from "~/src/presentation/components/shadcn/toggle-group"

import { CopyButton } from "~/src/presentation/components/custom/copy-button"
import { IconSymbol } from "~/src/presentation/components/custom/icons/icon-symbol"
import { IconUse } from "~/src/presentation/components/custom/icons/icon-use"
import { INIT_COMMAND_TAGS } from "~/src/presentation/components/custom/landing-page/components/init-command"
import { RunnerTabs } from "~/src/presentation/components/custom/landing-page/components/runner-tabs"

type StackExtra = (typeof STACK_EXTRAS)[number]

interface OptionGroup {
  readonly id: string
  readonly options: readonly Stack["option"][]
  readonly shared: readonly Stack["option"][]
}

const GROUPS = [...new Set(STACK_CHOICES.map(({ group }) => group)), CHOICE_GROUP.EXTRAS]

const LISTED_UNDER: Readonly<Record<string, string>> = { [CHOICE.FRAMEWORK]: CHOICE.LIBRARY }

const ROW_ENTER = { opacity: 0, x: -8 }
const ROW_SETTLED = { opacity: 1, x: 0 }

const OPTION_CLASSNAME =
  "h-auto cursor-pointer gap-0.5 rounded-md border border-border px-1.5 py-1 text-spec font-normal text-muted-foreground transition-colors duration-200 ease-exp hover:border-muted-foreground/30 hover:bg-transparent hover:text-foreground data-pressed:bg-muted data-selected:border-transparent data-selected:bg-muted data-selected:text-foreground disabled:border-dashed disabled:opacity-100"

const keepExtras = ({
  answers,
  extras,
}: {
  readonly answers: Stack["partialAnswers"]
  readonly extras: readonly StackExtra[]
}): readonly StackExtra[] => extras.filter((extra) => CLI_TEMPLATE_SUPPORT.extras.includes(extra.id) && isOptionAvailable(extra, answers))

const DEFAULT_STACK = resolveCliAnswers({ selection: {}, supported: CLI_TEMPLATE_SUPPORT.choices })

const COMING_MARK_CLASSNAME = "size-2.5 shrink-0"

const comingMarkId = (comingId: string): string => `${comingId}-mark`

const isRuled = (option: Stack["option"]): boolean => option.unavailableWhen !== undefined || option.visibleWhen !== undefined

const isListedUnder = ({
  option,
  parent,
  parentOptionIds,
}: {
  readonly option: Stack["option"]
  readonly parent: Stack["choice"]
  readonly parentOptionIds: readonly string[]
}): boolean => parentOptionIds.some((id) => isOptionVisible(option, { [parent.id]: id }))

const groupsOf = ({
  options,
  parent,
}: {
  readonly options: readonly Stack["option"][]
  readonly parent: Stack["choice"]
}): readonly OptionGroup[] =>
  parent.options.map(({ id }, index) => {
    const earlier = parent.options.slice(0, index).map((option) => option.id)
    const members = options.filter((option) => isListedUnder({ option, parent, parentOptionIds: [id] }))

    return {
      id,
      options: members.filter((option) => !isListedUnder({ option, parent, parentOptionIds: earlier })),
      shared: members.filter((option) => isListedUnder({ option, parent, parentOptionIds: earlier })),
    }
  })

interface OptionGroupRowProps {
  readonly children: ReactNode
  readonly label: string
  readonly shared: readonly string[]
}

const OptionGroupRow = ({ children, label, shared }: OptionGroupRowProps): JSX.Element => {
  const t = useTranslations("pages.landing.cli")
  const labelId = useId()

  return (
    <fieldset aria-labelledby={labelId} className="grid min-w-0 gap-1.5 sm:contents">
      <span className="text-label text-muted-foreground" id={labelId}>
        {label}
      </span>
      <div className="flex flex-wrap items-center gap-1.5">
        {children}
        {shared.map((name) => (
          <span className="text-spec text-muted-foreground" key={name}>
            {t("shared", { option: name })}
          </span>
        ))}
      </div>
    </fieldset>
  )
}

interface ChoiceRowProps extends Pick<ToggleButtonGroupProps, "disallowEmptySelection" | "onSelectionChange" | "selectionMode"> {
  readonly answers: Stack["partialAnswers"]
  readonly choiceId: string
  readonly comingId: string
  readonly options: readonly Stack["option"][]
  readonly picked: readonly Stack["option"][]
  readonly supported: readonly string[]
}

interface ArrivingOption {
  readonly arrivesWith: readonly Stack["answer"][]
  readonly option: Stack["option"]
}

const ChoiceRow = ({ answers, choiceId, comingId, options, picked, supported, ...selection }: ChoiceRowProps): JSX.Element => {
  const t = useTranslations("stack")
  const tCli = useTranslations("pages.landing.cli")
  const labelId = useId()
  const noteId = useId()
  const arrivingId = useId()
  const { list, name } = useStackNames()
  const parent = STACK_CHOICES.find((choice) => choice.id === LISTED_UNDER[choiceId])
  const arriving: readonly ArrivingOption[] = options
    .map((option) => ({ arrivesWith: cliArrivingWith([choiceId, option.id]), option }))
    .filter((entry) => entry.arrivesWith.length > 0)

  const optionLabel = ([questionId, optionId]: Stack["answer"]): string => t(`${questionId}.options.${optionId}`)

  const optionItem = (option: Stack["option"]): JSX.Element => {
    const isComing = !supported.includes(option.id)
    const isArriving = optionCoverage(CLI_TEMPLATE_SUPPORT, answers, [choiceId, option.id]).arriving !== undefined
    const isHidden = !isOptionVisible(option, answers)
    const isRuledOut = !isOptionAvailable(option, answers) || (isHidden && parent === undefined)
    const describedBy = [isComing && comingId, isArriving && `${arrivingId}-${option.id}`, (isRuledOut || isHidden) && noteId]
      .filter((id) => id !== false)
      .join(" ")

    return (
      <ToggleGroupItem
        className={cn(OPTION_CLASSNAME, { "line-through": isRuledOut })}
        id={option.id}
        isDisabled={isComing || isArriving || isRuledOut || isHidden}
        key={option.id}
        {...(describedBy !== "" && { "aria-describedby": describedBy })}
      >
        {optionLabel([choiceId, option.id])}
        {isComing && <IconUse className={COMING_MARK_CLASSNAME} symbolId={comingMarkId(comingId)} />}
      </ToggleGroupItem>
    )
  }

  return (
    <div className="grid gap-x-4 gap-y-2 px-4 py-3 md:col-span-2 md:grid-cols-subgrid md:items-baseline md:px-7 md:py-3.5">
      <dt className="text-label text-muted-foreground uppercase" id={labelId}>
        {t(`${choiceId}.label`)}
      </dt>
      <dd className="grid gap-3">
        <ToggleGroup
          aria-labelledby={labelId}
          className="flex-wrap gap-1.5 has-[>fieldset]:grid has-[>fieldset]:w-full has-[>fieldset]:gap-y-3 sm:has-[>fieldset]:grid-cols-[auto_1fr] sm:has-[>fieldset]:items-baseline sm:has-[>fieldset]:gap-y-1.5"
          selectedKeys={picked.map(({ id }) => id)}
          {...selection}
        >
          {parent === undefined && options.map((option) => optionItem(option))}
          {parent !== undefined &&
            groupsOf({ options, parent }).map((group) => (
              <OptionGroupRow
                key={group.id}
                label={t(`${parent.id}.options.${group.id}`)}
                shared={group.shared.map((option) => t(`${choiceId}.options.${option.id}`))}
              >
                {group.options.map((option) => optionItem(option))}
              </OptionGroupRow>
            ))}
        </ToggleGroup>
        {arriving.map(({ arrivesWith, option }) => (
          <p className="text-spec text-pretty text-muted-foreground" id={`${arrivingId}-${option.id}`} key={option.id}>
            {tCli("arriving", { answers: list(arrivesWith, "disjunction"), option: name([choiceId, option.id]) })}
          </p>
        ))}
        {options.some((option) => isRuled(option)) && (
          <p className="text-spec text-pretty text-muted-foreground" id={noteId}>
            {t(`${choiceId}.note`)}
          </p>
        )}
      </dd>
    </div>
  )
}

const PaneLabel = ({ children }: Readonly<{ children: string }>): JSX.Element => (
  <span className="text-label text-muted-foreground uppercase">{children}</span>
)

const CommandBlock = ({ lines }: Readonly<{ lines: readonly string[] }>): JSX.Element => {
  const t = useTranslations("pages.landing.cli")

  return (
    <div className="flex-1 px-4 py-6 md:px-7 md:py-7">
      <div className="flex items-center justify-between gap-4">
        <PaneLabel>{t("commandLabel")}</PaneLabel>
        <CopyButton copiedLabel={t("copied")} copyLabel={t("copy")} value={lines.join(" \\\n  ")} />
      </div>
      <code className="mt-4 block font-mono text-spec leading-relaxed">
        <span aria-hidden className="mr-2 text-muted-foreground/50 select-none">
          $
        </span>
        {lines.map((line, index) => (
          <span
            className={cn("whitespace-pre-wrap", { "block pl-6 text-muted-foreground": index > 0, "text-foreground": index <= 0 })}
            key={line}
          >
            {line}
            {index < lines.length - 1 ? " \\" : ""}
          </span>
        ))}
      </code>
    </div>
  )
}

const RunCount = ({ value }: Readonly<{ value: number }>): JSX.Element => {
  const count = useMotionValue(value)
  const rounded = useTransform(count, (current) => String(Math.round(current)))

  useEffect(() => {
    const controls = animate(count, value, EXP)

    return () => {
      controls.stop()
    }
  }, [count, value])

  return <m.span className="tabular-nums">{rounded}</m.span>
}

const RunOutput = ({ modules }: Readonly<{ modules: readonly string[] }>): JSX.Element => {
  const t = useTranslations("pages.landing.cli")

  return (
    <div className="w-full flex-1 px-4 py-6 md:px-7 md:py-7">
      <PaneLabel>{t("run.label")}</PaneLabel>

      <ul className="mt-4 grid w-fit grid-cols-2 gap-x-14 gap-y-3 text-spec text-muted-foreground">
        <AnimatePresence initial={false} mode="popLayout">
          {modules.map((name) => (
            <m.li
              animate={ROW_SETTLED}
              className="flex items-center gap-3"
              exit={ROW_ENTER}
              initial={ROW_ENTER}
              key={name}
              layout
              transition={EXP}
            >
              <span aria-hidden className="text-ring">
                ✓
              </span>
              {name}
            </m.li>
          ))}
        </AnimatePresence>
      </ul>
      <m.p className="mt-8 flex items-center gap-3 border-t border-border pt-6 text-body-sm text-foreground" layout transition={EXP_FAST}>
        <span aria-hidden className="size-1.25 shrink-0 rounded-full bg-ring" />
        <span>
          {t.rich("run.modules", { count: modules.length, counter: () => <RunCount value={modules.length} /> })}
          {TEXT_SEPARATOR}
          {t("run.green")}
        </span>
      </m.p>
    </div>
  )
}

const NextSteps = ({ dev }: Readonly<{ dev: string }>): JSX.Element => {
  const t = useTranslations("pages.landing.cli")

  return (
    <div className="w-full flex-1 px-4 py-6 md:px-7 md:py-7">
      <PaneLabel>{t("nextLabel")}</PaneLabel>
      <code className="mt-4 block font-mono text-spec leading-relaxed text-muted-foreground">
        <span className="block">
          <span aria-hidden className="mr-2 text-muted-foreground/50 select-none">
            $
          </span>
          {SCAFFOLD_CHANGE_DIRECTORY}
        </span>
        <span className="block">
          <span aria-hidden className="mr-2 text-muted-foreground/50 select-none">
            $
          </span>
          {dev}
        </span>
        <span className="mt-2 block text-muted-foreground">
          <span aria-hidden className="mr-2 select-none">
            →
          </span>
          {SCAFFOLD_DEV_URL}
        </span>
      </code>
    </div>
  )
}

export const CliConfigurator = (): JSX.Element => {
  const t = useTranslations("pages.landing.cli")
  const comingId = useId()
  const [answers, setAnswers] = useState<Stack["partialAnswers"]>(DEFAULT_STACK)
  const [extras, setExtras] = useState<readonly StackExtra[]>([])
  const [runner, setRunner] = useState<(typeof PACKAGE_MANAGERS)[number]>(PACKAGE_MANAGERS[0])

  const selection: Stack["partialAnswers"] = { ...answers, [CHOICE_GROUP.EXTRAS]: extras.map(({ id }) => id) }
  const rows = STACK_CHOICES.map((choice) => ({ choice, picked: choice.options.filter((option) => option.id === answers[choice.id]) }))
  const lines = [`${runner.exec} ${SCAFFOLD_TARGET}`, ...stackArguments(selection)]
  const modules = [
    ...STACK_MODULES.filter((module) => !("choiceId" in module) || answers[module.choiceId] !== NONE).map((module) => module.id),
    ...extras.map((extra) => extra.module),
  ]

  const select = ({ choiceId, optionId }: { readonly choiceId: string; readonly optionId: string }): void => {
    const next = resolveCliAnswers({ selection: { ...answers, [choiceId]: optionId }, supported: CLI_TEMPLATE_SUPPORT.choices })
    setAnswers(next)
    setExtras(keepExtras({ answers: next, extras }))
  }

  return (
    <div className="overflow-hidden border-y border-border sm:rounded-lg sm:border-x">
      <div className="flex flex-wrap items-center gap-x-6 border-b border-border bg-card px-3 md:px-5">
        <RunnerTabs className="w-auto border-b-0 py-2" onRunnerChange={setRunner} runner={runner.id} />
        <p className="flex items-center gap-1.5 px-2.5 pb-2.5 text-spec text-muted-foreground md:ml-auto md:pb-0">
          <IconSymbol className={COMING_MARK_CLASSNAME} symbolId={comingMarkId(comingId)}>
            <Hourglass />
          </IconSymbol>
          <span id={comingId}>{t("coming")}</span>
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
                {rows
                  .filter(({ choice }) => choice.group === group)
                  .map(({ choice, picked }) => (
                    <ChoiceRow
                      answers={selection}
                      choiceId={choice.id}
                      comingId={comingId}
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
                      picked={picked}
                      selectionMode="single"
                      supported={CLI_TEMPLATE_SUPPORT.choices[choice.id]}
                    />
                  ))}
                {group === CHOICE_GROUP.EXTRAS && (
                  <ChoiceRow
                    answers={selection}
                    choiceId={CHOICE_GROUP.EXTRAS}
                    comingId={comingId}
                    onSelectionChange={(keys) => {
                      setExtras(keepExtras({ answers, extras: STACK_EXTRAS.filter((extra) => keys.has(extra.id)) }))
                    }}
                    options={STACK_EXTRAS}
                    picked={extras}
                    selectionMode="multiple"
                    supported={CLI_TEMPLATE_SUPPORT.extras}
                  />
                )}
              </dl>
            </Fragment>
          ))}
        </div>

        <div className="flex flex-col divide-y divide-border bg-card">
          <CommandBlock lines={lines} />
          <RunOutput modules={modules} />
          <NextSteps dev={runner.dev} />
        </div>
      </div>

      <div className="flex flex-col gap-2 border-t border-border bg-card px-4 py-4 text-body-sm text-pretty text-muted-foreground md:px-7">
        <p className="text-foreground">{t.rich("generates", { ...CLI_GENERATION_VALUES, ...INIT_COMMAND_TAGS })}</p>
        <p>{t("choicesLabel")}</p>
      </div>
    </div>
  )
}
