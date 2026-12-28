import { STACK_CHOICES } from "@saasyland/stack"
import { render, screen, within } from "@testing-library/react"
import userEvent, { type UserEvent } from "@testing-library/user-event"
import { IntlProvider } from "use-intl"
import { describe, expect, it, vi } from "vite-plus/test"

import { MotionProvider } from "~/src/providers/motion-provider"

import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { CLI } from "~/src/modules/_core/constants/cli"

import { totalOf } from "~/src/lib/collections/total"

import { CliConfigurator } from "~/src/presentation/components/custom/landing-page/cli-configurator"

import english from "~/messages/en-US/pages.landing.json"
import choices from "~/messages/en-US/stack.json"

vi.mock(import("~/src/modules/_core/constants/cli"), async (importOriginal) => {
  const constants = await importOriginal()
  const stack = await import("@saasyland/stack")

  const TEMPLATE_SUPPORT = {
    arriving: [],
    choices: {
      ...constants.CLI.TEMPLATE_SUPPORT.choices,
      ...Object.fromEntries(stack.STACK_CHOICES.map((choice) => [choice.id, choice.options.map((option) => option.id)])),
    },
    extras: stack.STACK_EXTRAS.map((extra) => extra.id),
  }

  return { CLI: Object.assign(constants.CLI, { TEMPLATE_SUPPORT }) }
})

const { coming } = english.cli

const OPTION_COUNT = totalOf({ rows: STACK_CHOICES, value: (choice) => choice.options.length })

const renderConfigurator = (): UserEvent => {
  render(
    <IntlProvider locale={I18N.DEFAULT_LOCALE} messages={getTestMessages(I18N.DEFAULT_LOCALE)} timeZone={I18N.DEFAULT_TIMEZONE}>
      <MotionProvider>
        <CliConfigurator />
      </MotionProvider>
    </IntlProvider>,
  )

  return userEvent.setup({ delay: null })
}

const question = (label: string): HTMLElement => screen.getByRole("radiogroup", { name: label })

const answer = ({ label, option }: { readonly label: string; readonly option: string }): HTMLElement =>
  within(question(label)).getByRole("radio", { name: option })

const extra = (name: string): HTMLElement =>
  within(screen.getByRole("toolbar", { name: choices.extras.label })).getByRole("button", { name })

const optionCount = (): number => screen.getAllByRole("radio").filter((radio) => radio.closest("dl")).length

const command = (): string =>
  screen.getByText(`${CLI.RELEASE.SPEC} ${CLI.COMMAND.INIT} ${CLI.SCAFFOLD.DIR}`, { exact: false, selector: "code > span" }).closest("code")
    ?.textContent ?? ""

describe("CLI configurator once the templates generate every option", () => {
  it("enables every option no other answer rules out, without the reason for options that are coming", () => {
    renderConfigurator()

    expect(answer({ label: choices.framework.label, option: choices.framework.options.next })).toBeEnabled()
    expect(answer({ label: choices.framework.label, option: choices.framework.options.next })).not.toHaveAccessibleDescription()
    expect(answer({ label: choices.billing.label, option: choices.billing.options.polar })).toBeChecked()
    expect(extra(choices.extras.options.commerce)).toBeEnabled()
    expect(screen.queryByRole("radio", { description: coming })).not.toBeInTheDocument()
  })

  it("keeps every option in place, disabled with the reason its question gives, when other answers rule it out", async () => {
    const user = renderConfigurator()

    expect(optionCount()).toBe(OPTION_COUNT)

    for (const option of within(question(choices.api.label)).getAllByRole("radio")) {
      expect(option).toBeDisabled()
      expect(option).not.toBeChecked()
      expect(option).toHaveAccessibleDescription(choices.api.note)
    }

    expect(answer({ label: choices.runtime.label, option: choices.runtime.options.bun })).toHaveAccessibleDescription(choices.runtime.note)
    expect(answer({ label: choices.provider.label, option: choices.provider.options.neon })).toHaveAccessibleDescription(
      choices.provider.note,
    )
    expect(screen.getByText(choices.api.note)).toBeVisible()
    expect(command()).not.toContain("--api")

    await user.click(answer({ label: choices.deployment.label, option: choices.deployment.options.vercel }))

    expect(answer({ label: choices.database.label, option: choices.database.options.sqlite })).toBeDisabled()
    expect(answer({ label: choices.database.label, option: choices.database.options.sqlite })).toHaveAccessibleDescription(
      choices.database.note,
    )
    expect(answer({ label: choices.database.label, option: choices.database.options.postgres })).toBeChecked()
    expect(answer({ label: choices.provider.label, option: choices.provider.options.d1 })).toBeDisabled()
    expect(answer({ label: choices.provider.label, option: choices.provider.options.neon })).toBeChecked()
    expect(answer({ label: choices.provider.label, option: choices.provider.options.neon })).not.toHaveAccessibleDescription()
    expect(optionCount()).toBe(OPTION_COUNT)
  })

  it("reconciles the API, runtime and database answers when the architecture and deployment change", async () => {
    const user = renderConfigurator()

    await user.click(answer({ label: choices.architecture.label, option: choices.architecture.options.split }))

    expect(answer({ label: choices.api.label, option: choices.api.options.hono })).toBeChecked()
    expect(answer({ label: choices.api.label, option: choices.api.options.elysia })).toBeDisabled()
    expect(command()).toContain("--api hono")

    await user.click(answer({ label: choices.deployment.label, option: choices.deployment.options.self }))
    await user.click(answer({ label: choices.api.label, option: choices.api.options.elysia }))
    await user.click(answer({ label: choices.runtime.label, option: choices.runtime.options.bun }))
    await user.click(answer({ label: choices.database.label, option: choices.database.options.sqlite }))

    expect(answer({ label: choices.provider.label, option: choices.provider.options.turso })).toBeChecked()
    expect(command()).toContain("--provider turso")

    await user.click(answer({ label: choices.deployment.label, option: choices.deployment.options.cloudflare }))

    expect(answer({ label: choices.api.label, option: choices.api.options.hono })).toBeChecked()
    expect(answer({ label: choices.runtime.label, option: choices.runtime.options.node })).toBeChecked()
    expect(answer({ label: choices.provider.label, option: choices.provider.options.turso })).toBeChecked()

    await user.click(answer({ label: choices.architecture.label, option: choices.architecture.options.monolith }))

    expect(within(question(choices.api.label)).queryByRole("radio", { checked: true })).not.toBeInTheDocument()
    expect(command()).not.toContain("--api")
  })

  it("enables only the frameworks of the chosen UI library and moves the framework answer with the library", async () => {
    const user = renderConfigurator()

    expect(answer({ label: choices.library.label, option: choices.library.options.react })).toBeChecked()
    expect(answer({ label: choices.framework.label, option: choices.framework.options.tanstack })).toBeChecked()

    for (const framework of [choices.framework.options.analog, choices.framework.options.nuxt, choices.framework.options["solid-start"]]) {
      expect(answer({ label: choices.framework.label, option: framework })).toBeDisabled()
      expect(answer({ label: choices.framework.label, option: framework })).not.toHaveClass("line-through")
      expect(answer({ label: choices.framework.label, option: framework })).toHaveAccessibleDescription(choices.framework.note)
    }

    await user.click(answer({ label: choices.library.label, option: choices.library.options.angular }))

    expect(answer({ label: choices.framework.label, option: choices.framework.options.analog })).toBeChecked()
    expect(answer({ label: choices.framework.label, option: choices.framework.options["angular-ssr"] })).toBeEnabled()
    expect(answer({ label: choices.framework.label, option: choices.framework.options.tanstack })).toBeDisabled()
    expect(answer({ label: choices.framework.label, option: choices.framework.options.tanstack })).toHaveAccessibleDescription(
      choices.framework.note,
    )
    expect(command()).toMatch(/--library angular.+--framework analog/u)
  })
})

describe("CLI configurator runtimes, libraries and extras once the templates generate every option", () => {
  it("keeps TanStack Start for Solid, whose frameworks the arrow keys reach across the library groups", async () => {
    const user = renderConfigurator()

    await user.click(answer({ label: choices.library.label, option: choices.library.options.solid }))

    expect(answer({ label: choices.framework.label, option: choices.framework.options.tanstack })).toBeChecked()
    expect(answer({ label: choices.framework.label, option: choices.framework.options.tanstack })).not.toHaveAccessibleDescription()
    expect(answer({ label: choices.framework.label, option: choices.framework.options.next })).toBeDisabled()

    await user.click(answer({ label: choices.framework.label, option: choices.framework.options.tanstack }))
    await user.keyboard("{ArrowRight}")

    expect(answer({ label: choices.framework.label, option: choices.framework.options["solid-start"] })).toHaveFocus()

    await user.keyboard(" ")

    expect(answer({ label: choices.framework.label, option: choices.framework.options["solid-start"] })).toBeChecked()
    expect(command()).toMatch(/--library solid.+--framework solid-start/u)
    expect(optionCount()).toBe(OPTION_COUNT)
  })

  it("rules Deno out on Cloudflare and Vercel and Bun out on Cloudflare only", async () => {
    const user = renderConfigurator()

    expect(answer({ label: choices.runtime.label, option: choices.runtime.options.deno })).toBeDisabled()
    expect(answer({ label: choices.runtime.label, option: choices.runtime.options.deno })).toHaveAccessibleDescription(choices.runtime.note)

    await user.click(answer({ label: choices.deployment.label, option: choices.deployment.options.vercel }))

    expect(answer({ label: choices.runtime.label, option: choices.runtime.options.bun })).toBeEnabled()
    expect(answer({ label: choices.runtime.label, option: choices.runtime.options.deno })).toBeDisabled()

    await user.click(answer({ label: choices.deployment.label, option: choices.deployment.options.self }))
    await user.click(answer({ label: choices.runtime.label, option: choices.runtime.options.deno }))

    expect(command()).toContain("--runtime deno")

    await user.click(answer({ label: choices.deployment.label, option: choices.deployment.options.vercel }))

    expect(answer({ label: choices.runtime.label, option: choices.runtime.options.node })).toBeChecked()
    expect(command()).not.toContain("--runtime deno")
  })

  it("toggles extras and drops one from the command when another answer rules it out", async () => {
    const user = renderConfigurator()

    await user.click(extra(choices.extras.options.commerce))

    expect(extra(choices.extras.options.commerce)).toHaveAttribute("aria-pressed", "true")
    expect(command()).toContain("--with commerce")

    await user.click(extra(choices.extras.options.commerce))

    expect(command()).not.toContain("--with commerce")

    await user.click(extra(choices.extras.options.courses))
    await user.click(extra(choices.extras.options["post-editor"]))
    await user.click(answer({ label: choices.billing.label, option: choices.billing.options.none }))

    expect(extra(choices.extras.options.courses)).toBeDisabled()
    expect(extra(choices.extras.options.courses)).toHaveAttribute("aria-pressed", "false")
    expect(extra(choices.extras.options.courses)).toHaveAccessibleDescription(choices.extras.note)
    expect(command()).not.toContain("--with courses")
    expect(command()).toContain("--with post-editor")

    await user.click(answer({ label: choices.billing.label, option: choices.billing.options.polar }))

    expect(extra(choices.extras.options.courses)).toHaveAttribute("aria-pressed", "false")
    expect(command()).not.toContain("--with courses")
  })
})
