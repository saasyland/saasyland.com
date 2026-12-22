import { CHOICE, DEPLOYMENT, ORM, STACK_CHOICES, STACK_EXTRAS, stackArguments, stackZodSchemas } from "@saasyland/stack"
import { cleanup, render, screen, within } from "@testing-library/react"
import userEvent, { type UserEvent } from "@testing-library/user-event"
import { IntlProvider, type Messages, createTranslator } from "use-intl"
import { afterEach, describe, expect, it } from "vite-plus/test"

import { MotionProvider } from "~/src/providers/motion-provider"

import { formattedText, getTestMessages, matchedText } from "~/src/integrations/use-intl/__test__/fixtures/messages"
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

const answerArgument = ({ choiceId, optionId }: { readonly choiceId: string; readonly optionId: string }): string =>
  stackArguments(stackZodSchemas.flags.out.parse({ [choiceId]: optionId })).join(" ")

const COMING_OPTIONS = STACK_CHOICES.flatMap((choice) => {
  const supported: readonly string[] = CLI_TEMPLATE_SUPPORT.choices[choice.id]
  const names: Readonly<Record<string, string>> = choices[choice.id].options

  return choice.options
    .filter((option) => !supported.includes(option.id))
    .map((option) => ({ flag: answerArgument({ choiceId: choice.id, optionId: option.id }), name: names[option.id] }))
})

const EXTRA_NAMES: Readonly<Record<string, string>> = choices.extras.options

const GENERATED_EXTRAS: readonly string[] = CLI_TEMPLATE_SUPPORT.extras

const COMING_EXTRAS = STACK_EXTRAS.filter(({ id }) => !GENERATED_EXTRAS.includes(id)).map(({ id }) => EXTRA_NAMES[id])

const t = createTranslator<Messages>({ locale: I18N.DEFAULT_LOCALE, messages: getTestMessages(I18N.DEFAULT_LOCALE) })

const nameOf = ({ choiceId, optionId }: { readonly choiceId: string; readonly optionId: string }): string =>
  t("stack.phrases.name", { label: t(`stack.${choiceId}.options.${optionId}`), option: optionId })

const PRISMA = nameOf({ choiceId: CHOICE.ORM, optionId: ORM.PRISMA })

const SELF_HOSTED = nameOf({ choiceId: CHOICE.DEPLOYMENT, optionId: DEPLOYMENT.SELF })

const arriving = ({ answers, option }: { readonly answers: string; readonly option: string }): string =>
  t("pages.landing.cli.arriving", { answers, option })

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

const answer = ({ label, option }: { readonly label: string; readonly option: string }): HTMLElement =>
  within(question(label)).getByRole("radio", { name: option })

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
      expect(answer({ label, option })).toBeChecked()
      expect(answer({ label, option })).toBeEnabled()
      expect(answer({ label, option })).not.toHaveAccessibleDescription()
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
    expect(answer({ label: choices.framework.label, option: choices.framework.options.next })).toHaveAccessibleDescription(coming)
    expect(screen.getByText(coming)).toBeVisible()
  })

  it("gives an option that is coming and that another answer rules out both reasons", () => {
    renderConfigurator()

    expect(answer({ label: choices.runtime.label, option: choices.runtime.options.bun })).toHaveAccessibleDescription(
      `${coming} ${choices.runtime.note}`,
    )
    expect(answer({ label: choices.runtime.label, option: choices.runtime.options.deno })).toHaveAccessibleDescription(
      `${coming} ${choices.runtime.note}`,
    )

    for (const option of within(question(choices.api.label)).getAllByRole("radio")) {
      expect(option).toBeDisabled()
    }

    expect(answer({ label: choices.api.label, option: choices.api.options.hono })).toHaveAccessibleDescription(choices.api.note)
    expect(answer({ label: choices.api.label, option: choices.api.options.elysia })).toHaveAccessibleDescription(
      `${coming} ${choices.api.note}`,
    )
    expect(screen.getByText(choices.api.note)).toBeVisible()
    expect(command()).not.toContain("--api")
  })

  it("ignores a press on an option the templates do not generate yet", async () => {
    const user = renderConfigurator()
    const before = command()

    await user.click(answer({ label: choices.framework.label, option: choices.framework.options.next }))
    await user.click(answer({ label: choices.deployment.label, option: choices.deployment.options.vercel }))
    await user.click(extra(choices.extras.options.commerce))

    expect(answer({ label: choices.framework.label, option: choices.framework.options.tanstack })).toBeChecked()
    expect(answer({ label: choices.deployment.label, option: choices.deployment.options.cloudflare })).toBeChecked()
    expect(extra(choices.extras.options.commerce)).toHaveAttribute("aria-pressed", "false")
    expect(command()).toBe(before)
  })
})

describe("answering the CLI configurator", () => {
  it("answers a question the templates cover with either option and rewrites the command", async () => {
    const user = renderConfigurator()

    await user.click(answer({ label: choices.auth.label, option: choices.auth.options.none }))

    expect(answer({ label: choices.auth.label, option: choices.auth.options.none })).toBeChecked()
    expect(command()).toContain("--no-auth")
    expect(command()).not.toContain("--auth better-auth")

    await user.click(answer({ label: choices.auth.label, option: choices.auth.options["better-auth"] }))
    await user.click(answer({ label: choices.auth.label, option: choices.auth.options["better-auth"] }))

    expect(answer({ label: choices.auth.label, option: choices.auth.options["better-auth"] })).toBeChecked()
    expect(command()).toContain("--auth better-auth")
  })

  it("moves the arrow keys only between options the templates generate, and leaves the question with Tab", async () => {
    const user = renderConfigurator()

    await user.click(answer({ label: choices.framework.label, option: choices.framework.options.tanstack }))
    await user.keyboard("{ArrowRight}")

    expect(answer({ label: choices.framework.label, option: choices.framework.options.tanstack })).toHaveFocus()

    await user.keyboard(" ")

    expect(answer({ label: choices.framework.label, option: choices.framework.options.tanstack })).toBeChecked()
    expect(command()).toContain("--framework tanstack")

    await user.click(answer({ label: choices.auth.label, option: choices.auth.options["better-auth"] }))
    await user.keyboard("{ArrowRight}")

    expect(answer({ label: choices.auth.label, option: choices.auth.options.none })).toHaveFocus()

    await user.keyboard(" ")

    expect(answer({ label: choices.auth.label, option: choices.auth.options.none })).toBeChecked()
    expect(command()).toContain("--no-auth")

    await user.keyboard("{ArrowLeft}{Enter}")

    expect(answer({ label: choices.auth.label, option: choices.auth.options["better-auth"] })).toBeChecked()

    await user.tab()

    expect(answer({ label: choices.email.label, option: choices.email.options.resend })).toHaveFocus()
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

    expect(screen.getByText(arriving({ answers: SELF_HOSTED, option: PRISMA }))).toBeVisible()
    expect(screen.getByText(arriving({ answers: PRISMA, option: SELF_HOSTED }))).toBeVisible()
    expect(answer({ label: choices.orm.label, option: choices.orm.options.prisma })).toBeEnabled()
    expect(answer({ label: choices.orm.label, option: choices.orm.options.prisma })).not.toHaveAccessibleDescription()
  })

  it("disables an answer the templates do not generate with the current answers yet, and points it at the answers it waits for", async () => {
    const user = renderConfigurator()

    await user.click(answer({ label: choices.deployment.label, option: choices.deployment.options.self }))

    const prisma = answer({ label: choices.orm.label, option: choices.orm.options.prisma })

    expect(prisma).toBeDisabled()
    expect(prisma).toHaveAccessibleDescription(arriving({ answers: SELF_HOSTED, option: PRISMA }))
    expect(prisma).toHaveTextContent(choices.orm.options.prisma)
    expect(answer({ label: choices.orm.label, option: choices.orm.options.drizzle })).toBeChecked()
    expect(command()).toContain("--deploy self")

    await user.click(prisma)

    expect(answer({ label: choices.orm.label, option: choices.orm.options.drizzle })).toBeChecked()
  })

  it("enables the answer again once the answer it waits for is no longer chosen", async () => {
    const user = renderConfigurator()

    await user.click(answer({ label: choices.orm.label, option: choices.orm.options.prisma }))
    const self = answer({ label: choices.deployment.label, option: choices.deployment.options.self })

    expect(self).toBeDisabled()
    expect(self).toHaveAccessibleDescription(arriving({ answers: PRISMA, option: SELF_HOSTED }))
    expect(command()).toContain("--orm prisma")

    await user.click(answer({ label: choices.orm.label, option: choices.orm.options.drizzle }))

    expect(self).toBeEnabled()
    expect(self).not.toHaveAccessibleDescription()
  })
})

describe("CLI configurator UI library", () => {
  it("asks for the UI library first and lists every framework under the library it runs on, with TanStack Start under React and Solid", () => {
    renderConfigurator()
    const [firstQuestion] = screen.getAllByRole("term")

    expect(firstQuestion).toHaveTextContent(choices.library.label)

    for (const library of [choices.library.options.angular, choices.library.options.vue, choices.library.options.svelte]) {
      expect(answer({ label: choices.library.label, option: library })).toBeDisabled()
      expect(answer({ label: choices.library.label, option: library })).toHaveAccessibleDescription(coming)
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
      matchedText(formattedText({ message: english.cli.shared, values: { option: choices.framework.options.tanstack } })),
    )
    expect(answer({ label: choices.framework.label, option: choices.framework.options.analog })).toHaveAccessibleDescription(
      `${coming} ${choices.framework.note}`,
    )
    expect(answer({ label: choices.framework.label, option: choices.framework.options.next })).toHaveAccessibleDescription(coming)
    expect(screen.getByText(matchedText(choices.framework.note))).toBeVisible()
  })
})
