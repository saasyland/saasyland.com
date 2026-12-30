import type { HydrationOptions } from "react-dom/client"
import { renderToString } from "react-dom/server"

import { fireEvent, render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { IntlProvider } from "use-intl/react"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { THEME } from "~/src/modules/_core/constants/theme"

import { selectTriggerNamed } from "~/src/lib/testing/lib/select-trigger-name"
import { setThemeMock, themeState } from "~/src/lib/testing/mocks/wrksz-themes"

import { ThemeSwitch } from "~/src/presentation/components/custom/docs/theme-switch"

import componentsCustomThemeSwitchMessages from "~/messages/en-US/components.custom.theme-switch.json"

const messages = getTestMessages(I18N.SUPPORTED_LOCALE.EN_US)
const labels = componentsCustomThemeSwitchMessages

const renderThemeSwitch = () =>
  render(
    <IntlProvider locale={I18N.SUPPORTED_LOCALE.EN_US} messages={messages}>
      <ThemeSwitch />
    </IntlProvider>,
  )

describe("theme switch", () => {
  beforeEach(() => {
    themeState.value = THEME.NAME.SYSTEM
  })

  it("hydrates the server placeholder into the saved browser theme without a mismatch", async () => {
    themeState.value = undefined
    const element = (
      <IntlProvider locale={I18N.SUPPORTED_LOCALE.EN_US} messages={messages}>
        <ThemeSwitch />
      </IntlProvider>
    )
    document.body.innerHTML = `<div data-testid="theme-hydration-root">${renderToString(element)}</div>`
    const container = screen.getByTestId("theme-hydration-root")

    expect(container.querySelector('[data-slot="skeleton"]')).not.toBeNull()
    expect(within(container).queryByRole("button")).toBeNull()

    themeState.value = THEME.NAME.DARK
    const onRecoverableError = vi.fn<NonNullable<HydrationOptions["onRecoverableError"]>>()
    render(element, { container, hydrate: true, onRecoverableError })

    await expect(within(container).findByRole("button", { name: selectTriggerNamed(labels.dark) })).resolves.toBeInTheDocument()
    expect(container.querySelector('[data-slot="skeleton"]')).toBeNull()
    expect(onRecoverableError).not.toHaveBeenCalled()
    expect(setThemeMock).not.toHaveBeenCalled()
  })

  it("keeps the saved theme when the native select receives an empty value", async () => {
    renderThemeSwitch()
    await screen.findByRole("button", { name: selectTriggerNamed(labels.system) })

    fireEvent.change(screen.getByRole("combobox", { hidden: true }), { target: { value: "" } })

    expect(setThemeMock).not.toHaveBeenCalled()
    expect(screen.getByRole("button", { name: selectTriggerNamed(labels.system) })).toBeInTheDocument()
  })

  it("renders the translated current theme after hydration", async () => {
    renderThemeSwitch()

    await expect(screen.findByRole("button", { name: selectTriggerNamed(labels.system) })).resolves.toBeInTheDocument()
  })

  it("shows the placeholder when no theme is selected", async () => {
    themeState.value = undefined
    renderThemeSwitch()

    await expect(screen.findByRole("button", { name: selectTriggerNamed(labels.placeholder) })).resolves.toBeInTheDocument()
  })

  it("keeps the current theme when opening without selecting an option", async () => {
    const user = userEvent.setup({ delay: null })
    renderThemeSwitch()

    await user.click(await screen.findByRole("button", { name: selectTriggerNamed(labels.system) }))

    await expect(screen.findByRole("option", { name: labels.dark })).resolves.toBeVisible()
    expect(setThemeMock).not.toHaveBeenCalled()
  })

  it("updates the theme when an option is selected", async () => {
    const user = userEvent.setup({ delay: null })
    renderThemeSwitch()

    await user.click(await screen.findByRole("button", { name: selectTriggerNamed(labels.system) }))
    await user.click(await screen.findByRole("option", { name: labels.dark }))

    expect(setThemeMock).toHaveBeenCalledWith(THEME.NAME.DARK)
  })
})
