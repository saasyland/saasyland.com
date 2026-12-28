import { describe, expect, it } from "vite-plus/test"

import { renderWithRouter } from "~/src/lib/testing/render/render"

import { expectMarketingSkeleton } from "~/src/presentation/components/custom/page/__test__/fixtures/marketing-pending"
import { WithdrawalPending } from "~/src/presentation/components/custom/withdrawal/withdrawal-pending"

import { ROUTES } from "~/src/routes"

describe(WithdrawalPending, () => {
  it.each([ROUTES.WITHDRAWAL, `/uk-UA${ROUTES.WITHDRAWAL}`])("renders the withdrawal page skeleton at %s", (path) => {
    expectMarketingSkeleton({ Page: WithdrawalPending, path })
  })

  it("draws a label and a field for each detail of the statement, and the confirm button", () => {
    const { container } = renderWithRouter({ ui: <WithdrawalPending /> })

    expect(container.querySelectorAll(".h-9.w-full.rounded-md")).toHaveLength(3)
    expect(container.querySelectorAll(".h-9.w-40.rounded-md")).toHaveLength(1)
  })
})
