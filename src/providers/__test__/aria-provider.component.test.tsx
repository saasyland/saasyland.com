import type { ReactNode } from "react"

import { CalendarDate } from "@internationalized/date"
import { RouterContextProvider } from "@tanstack/react-router"
import { getRequest } from "@tanstack/react-start/server"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { Link } from "react-aria-components"
import { describe, expect, it, vi } from "vite-plus/test"

import { AriaProvider } from "~/src/providers/aria-provider"

import { SETTINGS } from "~/src/modules/_core/constants/settings"

import { createTestRouter } from "~/src/lib/testing/render/render"

import { Calendar } from "~/src/presentation/components/shadcn/calendar"

import { ROUTES } from "~/src/routes"

const POLISH_PATH = "/pl-PL"

const renderInProvider = (ui: ReactNode) => {
  vi.mocked(getRequest).mockReturnValue(new Request(`http://localhost${POLISH_PATH}`))
  const router = createTestRouter({ path: POLISH_PATH })
  render(
    <RouterContextProvider router={router}>
      <AriaProvider>{ui}</AriaProvider>
    </RouterContextProvider>,
  )

  return { router, user: userEvent.setup({ delay: null }) }
}

describe(AriaProvider, () => {
  it("gives React Aria links and calendar labels the selected app locale", () => {
    renderInProvider(
      <>
        <Link href={ROUTES.ADMIN.INDEX}>Console</Link>
        <Link href="/#pricing">Pricing</Link>
        <Link href={{ search: { tab: SETTINGS.TAB.SECURITY }, to: ROUTES.ADMIN.SETTINGS }}>Security</Link>
        <Calendar aria-label="Calendar" defaultValue={new CalendarDate(2026, 9, 6)} />
      </>,
    )

    expect(screen.getByRole("link", { name: "Console" })).toHaveAttribute("href", `${POLISH_PATH}${ROUTES.ADMIN.INDEX}`)
    expect(screen.getByRole("link", { name: "Pricing" })).toHaveAttribute("href", `${POLISH_PATH}#pricing`)
    expect(screen.getByRole("link", { name: "Security" })).toHaveAttribute(
      "href",
      `${POLISH_PATH}${ROUTES.ADMIN.SETTINGS}?tab=${SETTINGS.TAB.SECURITY}`,
    )
    expect(screen.getByText("wrzesień 2026")).toBeVisible()
  })

  it("opens a link's address with its search and its router options through TanStack Router", async () => {
    const { router, user } = renderInProvider(
      <Link href={`${ROUTES.ADMIN.SETTINGS}?tab=${SETTINGS.TAB.SECURITY}`} routerOptions={{ replace: true }}>
        Security
      </Link>,
    )
    const entries = router.history.length

    await user.click(screen.getByRole("link", { name: "Security" }))

    await waitFor(() => {
      expect(router.state.location).toMatchObject({ pathname: ROUTES.ADMIN.SETTINGS, search: { tab: SETTINGS.TAB.SECURITY } })
    })

    expect(router.history).toHaveLength(entries)
  })

  it("opens a link given as router options", async () => {
    const { router, user } = renderInProvider(
      <Link href={{ search: { tab: SETTINGS.TAB.SECURITY }, to: ROUTES.ADMIN.SETTINGS }}>Security</Link>,
    )

    await user.click(screen.getByRole("link", { name: "Security" }))

    await waitFor(() => {
      expect(router.state.location).toMatchObject({ pathname: ROUTES.ADMIN.SETTINGS, search: { tab: SETTINGS.TAB.SECURITY } })
    })
  })
})
