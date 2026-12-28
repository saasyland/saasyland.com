import { CatchBoundary } from "@tanstack/react-router"
import { screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { startPageLeaving } from "~/src/lib/browser/__test__/fixtures/page-leaving"
import { MISSING_CHUNK } from "~/src/lib/browser/__test__/fixtures/stale-build"

import { renderAdmin } from "~/src/presentation/components/custom/admin/__test__/fixtures"
import { UnavailablePanel } from "~/src/presentation/components/custom/admin/dashboard/unavailable-panel"
import { DefaultError } from "~/src/presentation/components/custom/page/default-error"

import dashboardMessages from "~/messages/en-US/pages.admin.dashboard.json"

const Failing = ({ error }: { readonly error: Error }): never => {
  throw error
}

const renderFailedPanel = (error: Error) => {
  vi.spyOn(console, "error").mockReturnValue()

  return renderAdmin({
    ui: (
      <CatchBoundary errorComponent={DefaultError} getResetKey={() => "page"}>
        <CatchBoundary errorComponent={UnavailablePanel} getResetKey={() => "panel"}>
          <Failing error={error} />
        </CatchBoundary>
      </CatchBoundary>
    ),
  })
}

afterEach(() => {
  sessionStorage.clear()
})

describe(UnavailablePanel, () => {
  it("says the panel could not load when its source fails", () => {
    const { container } = renderFailedPanel(new Error("D1 unavailable"))

    expect(screen.getByText(dashboardMessages.unavailable.panel)).toBeVisible()
    expect(container.querySelector("[data-slot=default-error]")).not.toBeInTheDocument()
  })

  it("hands code that a newer deploy removed to DefaultError, which loads the page again", () => {
    startPageLeaving()
    const { container } = renderFailedPanel(MISSING_CHUNK)

    expect(container.querySelector("[data-slot=default-error]")).toHaveAttribute("aria-busy", "true")
    expect(Object.keys(sessionStorage).filter((key) => key.startsWith("stale-build-reload:"))).toHaveLength(1)
    expect(screen.queryByText(dashboardMessages.unavailable.panel)).not.toBeInTheDocument()
  })
})
