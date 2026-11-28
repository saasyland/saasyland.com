import { STACK_CHOICES, STACK_EXTRAS, stackArguments, stackZodSchemas } from "@saasyland/stack"
import { cleanup, render, screen, within } from "@testing-library/react"
import userEvent, { type UserEvent } from "@testing-library/user-event"
import { IntlProvider } from "use-intl"
import { afterEach, describe, expect, it } from "vite-plus/test"

import { MotionProvider } from "~/src/providers/motion-provider"

import { getTestMessages, matchedText } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { CLI_TEMPLATE_SUPPORT, PACKAGE_MANAGER, SCAFFOLD_TARGET } from "~/src/data/cli"

import { CliConfigurator } from "~/src/presentation/components/custom/landing-page/components/cli-configurator"

import english from "~/messages/en-US/pages.landing.json"
import choices from "~/messages/en-US/stack.json"

const { coming } = english.cli

const INIT_YES_ANSWERS = [
  { label: choices.library.label, option: choices.library.options.react },
  { label: choices.framework.label, option: choices.framework.options.tanstack },
  { label: choices.architecture.label, option: choices.architecture.options.monolith },
  { label: choices.deployment.label, option: choices.deployment.options.cloudflare },
  { label: choices.runtime.label, option: choices.runtime.options.node },
  { label: choices.database.label, option: choices.database.options.sqlite },
  { label: choices.provider.label, option: choices.provider.options.d1 },
  { label: choices.orm.label, option: choices.orm.options.drizzle },
  { label: choices.tenancy.label, option: choices.tenancy.options.single },
  { label: choices.auth.label, option: choices.auth.options["better-auth"] },
  { label: choices.email.label, option: choices.email.options.resend },
  { label: choices.billing.label, option: choices.billing.options.polar },
  { label: choices.content.label, option: choices.content.options.mdx },
]

const answerArgument = (choiceId: string, optionId: string): string =>
  stackArguments(stackZodSchemas.flags.out.parse({ [choiceId]: optionId })).join(" ")

const COMING_OPTIONS = STACK_CHOICES.flatMap((choice) => {
  const supported: readonly string[] = CLI_TEMPLATE_SUPPORT.choices[choice.id]
  const names: Readonly<Record<string, string>> = choices[choice.id].options

  return choice.options
    .filter((option) => !supported.includes(option.id))
    .map((option) => ({ flag: answerArgument(choice.id, option.id), name: names[option.id] }))
})

const EXTRA_NAMES: Readonly<Record<string, string>> = choices.extras.options

const GENERATED_EXTRAS: readonly string[] = CLI_TEMPLATE_SUPPORT.extras

const COMING_EXTRAS = STACK_EXTRAS.filter(({ id }) => !GENERATED_EXTRAS.includes(id)).map(({ id }) => EXTRA_NAMES[id])

const arriving = (option: string, answers: string): string => english.cli.arriving.replace("{option}", option).replace("{answers}", answers)

const isComing = (description: string): boolean => description.startsWith(coming)

const renderConfigurator = (): UserEvent => {
  render(
    <IntlProvider locale={I18N.DEFAULT_LOCALE} messages={getTestMessages(I18N.DEFAULT_LOCALE)} timeZone="UTC">
      <MotionProvider>
        <CliConfigurator />
      </MotionProvider>
    </IntlProvider>,
  )

  return userEvent.setup({ delay: null })
}

const question = (label: string): HTMLElement => screen.getByRole("radiogroup", { name: label })

const libraryGroup = (library: string): HTMLElement => within(question(choices.framework.label)).getByRole("group", { name: library })

const answer = (label: string, option: string): HTMLElement => within(question(label)).getByRole("radio", { name: option })

const extra = (name: string): HTMLElement =>
  within(screen.getByRole("toolbar", { name: choices.extras.label })).getByRole("button", { name })

const command = (): string =>
  screen.getByText(SCAFFOLD_TARGET, { exact: false, selector: "code > span" }).closest("code")?.textContent ?? ""

afterEach(() => {
  cleanup()
})

describe("CLI configurator", () => {
  it("opens on the answers init --yes resolves from what the templates generate, and its command holds only those", () => {
    renderConfigurator()

    for (const choice of STACK_CHOICES) {
      expect(within(question(choices[choice.id].label)).getAllByRole("radio")).toHaveLength(choice.options.length)
    }
    for (const { label, option } of INIT_YES_ANSWERS) {
      expect(answer(label, option)).toBeChecked()
      expect(answer(label, option)).toBeEnabled()
      expect(answer(label, option)).not.toHaveAccessibleDescription()
    }
    expect(within(question(choices.api.label)).queryByRole("radio", { checked: true })).not.toBeInTheDocument()
    expect(command()).toMatch(/--library react.+--framework tanstack/u)
    expect(command()).toContain("--billing polar")
    for (const { flag } of COMING_OPTIONS) {
      expect(command()).not.toContain(flag)
    }
    for (const { id } of STACK_EXTRAS) {
      expect(command()).not.toContain(stackArguments({ extras: [id] }).join(" "))
    }
  })

  it("keeps every option the templates do not generate yet in its place, disabled, with the reason beside the options", () => {
    renderConfigurator()

    const comingOptions = screen.getAllByRole("radio", { description: isComing })
    expect(comingOptions.map((option) => option.textContent)).toStrictEqual(COMING_OPTIONS.map(({ name }) => name))
    for (const option of comingOptions) {
      expect(option).toBeDisabled()
      expect(option).not.toBeChecked()
    }
    const comingExtras = screen.getAllByRole("button", { description: isComing })
    expect(comingExtras.map((option) => option.textContent)).toStrictEqual(COMING_EXTRAS)
    for (const option of comingExtras) {
      expect(option).toBeDisabled()
      expect(option).toHaveAttribute("aria-pressed", "false")
    }
    expect(extra(choices.extras.options["page-builder"])).toHaveAccessibleDescription(coming)
    expect(answer(choices.framework.label, choices.framework.options.next)).toHaveAccessibleDescription(coming)
    expect(screen.getByText(coming)).toBeVisible()
  })

  it("gives an option that is coming and that another answer rules out both reasons", () => {
    renderConfigurator()

    expect(answer(choices.runtime.label, choices.runtime.options.bun)).toHaveAccessibleDescription(`${coming} ${choices.runtime.note}`)
    expect(answer(choices.runtime.label, choices.runtime.options.deno)).toHaveAccessibleDescription(`${coming} ${choices.runtime.note}`)
    for (const option of within(question(choices.api.label)).getAllByRole("radio")) {
      expect(option).toBeDisabled()
    }
    expect(answer(choices.api.label, choices.api.options.hono)).toHaveAccessibleDescription(choices.api.note)
    expect(answer(choices.api.label, choices.api.options.elysia)).toHaveAccessibleDescription(`${coming} ${choices.api.note}`)
    expect(screen.getByText(choices.api.note)).toBeVisible()
    expect(command()).not.toContain("--api")
  })

  it("ignores a press on an option the templates do not generate yet", async () => {
    const user = renderConfigurator()
    const before = command()

    await user.click(answer(choices.framework.label, choices.framework.options.next))
    await user.click(answer(choices.deployment.label, choices.deployment.options.vercel))
    await user.click(extra(choices.extras.options.commerce))

    expect(answer(choices.framework.label, choices.framework.options.tanstack)).toBeChecked()
    expect(answer(choices.deployment.label, choices.deployment.options.cloudflare)).toBeChecked()
    expect(extra(choices.extras.options.commerce)).toHaveAttribute("aria-pressed", "false")
    expect(command()).toBe(before)
  })

  it("answers a question the templates cover with either option and rewrites the command", async () => {
    const user = renderConfigurator()

    await user.click(answer(choices.auth.label, choices.auth.options.none))
    expect(answer(choices.auth.label, choices.auth.options.none)).toBeChecked()
    expect(command()).toContain("--no-auth")
    expect(command()).not.toContain("--auth better-auth")

    await user.click(answer(choices.auth.label, choices.auth.options["better-auth"]))
    await user.click(answer(choices.auth.label, choices.auth.options["better-auth"]))
    expect(answer(choices.auth.label, choices.auth.options["better-auth"])).toBeChecked()
    expect(command()).toContain("--auth better-auth")
  })

  it("moves the arrow keys only between options the templates generate, and leaves the question with Tab", async () => {
    const user = renderConfigurator()

    await user.click(answer(choices.framework.label, choices.framework.options.tanstack))
    await user.keyboard("{ArrowRight}")
    expect(answer(choices.framework.label, choices.framework.options.tanstack)).toHaveFocus()
    await user.keyboard(" ")
    expect(answer(choices.framework.label, choices.framework.options.tanstack)).toBeChecked()
    expect(command()).toContain("--framework tanstack")

    await user.click(answer(choices.auth.label, choices.auth.options["better-auth"]))
    await user.keyboard("{ArrowRight}")
    expect(answer(choices.auth.label, choices.auth.options.none)).toHaveFocus()
    await user.keyboard(" ")
    expect(answer(choices.auth.label, choices.auth.options.none)).toBeChecked()
    expect(command()).toContain("--no-auth")

    await user.keyboard("{ArrowLeft}{Enter}")
    expect(answer(choices.auth.label, choices.auth.options["better-auth"])).toBeChecked()

    await user.tab()
    expect(answer(choices.email.label, choices.email.options.resend)).toHaveFocus()
  })

  it("counts the modules it lists in the output, in the plural the count takes", () => {
    renderConfigurator()

    const summary = screen.getByText(/modules wired/u)
    const wired = summary.closest("div")?.querySelectorAll("li").length
    expect(wired).toBeGreaterThan(1)
    expect(summary).toHaveTextContent(`${String(wired)} modules wired · ${english.cli.run.green}`)
  })

  it("copies the selected runner with matching development instructions", async () => {
    const user = renderConfigurator()

    await user.click(screen.getByRole("radio", { name: PACKAGE_MANAGER.PNPM.id }))
    await user.click(screen.getByRole("button", { name: english.cli.copy }))
    const copied = await navigator.clipboard.readText()
    expect(copied).toContain(`${PACKAGE_MANAGER.PNPM.exec} ${SCAFFOLD_TARGET}`)
    expect(copied).toContain("--billing polar")
    expect(copied).not.toContain("--with")
    expect(screen.getByText(PACKAGE_MANAGER.PNPM.dev)).toBeVisible()
  })
})

describe("CLI configurator arriving combinations", () => {
  it("names under each question the answers an option is not generated with yet, before any of them is chosen", () => {
    renderConfigurator()

    const prismaConflicts = new Intl.ListFormat(I18N.DEFAULT_LOCALE, { type: "disjunction" }).format([
      choices.deployment.options.self,
      choices.architecture.options.split,
    ])
    expect(screen.getByText(arriving(choices.billing.options.stripe, choices.architecture.options.split))).toBeVisible()
    expect(screen.getByText(arriving(choices.orm.options.prisma, prismaConflicts))).toBeVisible()
    expect(answer(choices.billing.label, choices.billing.options.stripe)).toBeEnabled()
    expect(answer(choices.billing.label, choices.billing.options.stripe)).not.toHaveAccessibleDescription()
  })

  it("disables an answer the templates do not generate with the current answers yet, and points it at the answers it waits for", async () => {
    const user = renderConfigurator()

    await user.click(answer(choices.architecture.label, choices.architecture.options.split))

    const stripe = answer(choices.billing.label, choices.billing.options.stripe)
    expect(stripe).toBeDisabled()
    expect(stripe).toHaveAccessibleDescription(arriving(choices.billing.options.stripe, choices.architecture.options.split))
    expect(stripe).toHaveTextContent(choices.billing.options.stripe)
    expect(answer(choices.deployment.label, choices.deployment.options.self)).toBeDisabled()
    expect(extra(choices.extras.options.realtime)).toBeDisabled()
    expect(extra(choices.extras.options.realtime)).toHaveAccessibleDescription(
      arriving(choices.extras.options.realtime, choices.architecture.options.split),
    )
    expect(answer(choices.billing.label, choices.billing.options.polar)).toBeChecked()
    expect(command()).toContain("--arch split")

    await user.click(stripe)
    expect(answer(choices.billing.label, choices.billing.options.polar)).toBeChecked()
  })

  it("disables an answer while an extra it waits for is on, and enables it again once the extra is off", async () => {
    const user = renderConfigurator()

    await user.click(extra(choices.extras.options.realtime))
    const split = answer(choices.architecture.label, choices.architecture.options.split)
    expect(split).toBeDisabled()
    expect(split).toHaveAccessibleDescription(
      arriving(
        choices.architecture.options.split,
        new Intl.ListFormat(I18N.DEFAULT_LOCALE, { type: "disjunction" }).format([
          choices.billing.options.stripe,
          choices.deployment.options.self,
          choices.orm.options.prisma,
          choices.extras.options.realtime,
        ]),
      ),
    )
    expect(command()).toContain("--with realtime")

    await user.click(extra(choices.extras.options.realtime))
    expect(split).toBeEnabled()
    expect(split).not.toHaveAccessibleDescription()
  })
})

describe("CLI configurator UI library", () => {
  it("asks for the UI library first and lists every framework under the library it runs on, with TanStack Start under React and Solid", () => {
    renderConfigurator()

    expect(screen.getAllByRole("term")[0]).toHaveTextContent(choices.library.label)
    for (const library of [choices.library.options.angular, choices.library.options.vue, choices.library.options.svelte]) {
      expect(answer(choices.library.label, library)).toBeDisabled()
      expect(answer(choices.library.label, library)).toHaveAccessibleDescription(coming)
    }
    expect(
      within(libraryGroup(choices.library.options.react))
        .getAllByRole("radio")
        .map((radio) => radio.textContent),
    ).toStrictEqual([choices.framework.options.tanstack, choices.framework.options.next, choices.framework.options["react-router"]])
    expect(
      within(libraryGroup(choices.library.options.angular))
        .getAllByRole("radio")
        .map((radio) => radio.textContent),
    ).toStrictEqual([choices.framework.options.analog, choices.framework.options["angular-ssr"]])
    expect(within(libraryGroup(choices.library.options.vue)).getByRole("radio")).toHaveTextContent(choices.framework.options.nuxt)
    expect(within(libraryGroup(choices.library.options.svelte)).getByRole("radio")).toHaveTextContent(choices.framework.options.sveltekit)
    expect(within(libraryGroup(choices.library.options.solid)).getByRole("radio")).toHaveTextContent(
      choices.framework.options["solid-start"],
    )
    expect(libraryGroup(choices.library.options.solid)).toHaveTextContent(
      matchedText(english.cli.shared.replace("{option}", choices.framework.options.tanstack)),
    )
    expect(answer(choices.framework.label, choices.framework.options.analog)).toHaveAccessibleDescription(
      `${coming} ${choices.framework.note}`,
    )
    expect(answer(choices.framework.label, choices.framework.options.next)).toHaveAccessibleDescription(coming)
    expect(screen.getByText(matchedText(choices.framework.note))).toBeVisible()
  })
})
