import { CalendarDate } from "@internationalized/date"
import { getRequest } from "@tanstack/react-start/server"
import { screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { Link } from "react-aria-components"
import { expect, it, vi } from "vite-plus/test"

import { createTestRouter, renderWithRouter } from "~/src/platform/testing/lib/render"

import { AriaProvider } from "~/src/providers/aria-provider"

import { Calendar } from "~/src/presentation/components/shadcn/calendar"

const renderLink = () => {
  vi.mocked(getRequest).mockReturnValue(new Request("http://localhost/pl-PL"))
  const router = createTestRouter("/pl-PL")
  const navigate = vi.spyOn(router, "navigate").mockResolvedValue()
  renderWithRouter(
    <AriaProvider>
      <Link href="/admin">Console</Link>
      <Link href="/#pricing">Pricing</Link>
      <Link href="/app/settings?tab=security" routerOptions={{ replace: true }}>
        Security
      </Link>
      <Calendar aria-label="Calendar" defaultValue={new CalendarDate(2026, 9, 6)} />
    </AriaProvider>,
    { router },
  )
  return navigate
}
it("gives React Aria links and calendar labels the selected app locale", () => {
  renderLink()
  expect(screen.getByRole("link", { name: "Console" })).toHaveAttribute("href", "/pl-PL/admin")
  expect(screen.getByRole("link", { name: "Pricing" })).toHaveAttribute("href", "/pl-PL#pricing")
  expect(screen.getByText("wrzesień 2026")).toBeVisible()
})
it("navigates through TanStack Router on click, with the whole address as the href and the link's router options", async () => {
  const navigate = renderLink()
  const user = userEvent.setup({ delay: null })

  await user.click(screen.getByRole("link", { name: "Console" }))
  expect(navigate).toHaveBeenLastCalledWith({ href: "/admin" })

  await user.click(screen.getByRole("link", { name: "Security" }))
  expect(navigate).toHaveBeenLastCalledWith({ href: "/app/settings?tab=security", replace: true })
})
