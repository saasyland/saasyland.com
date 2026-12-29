import type { ReactElement } from "react"

import { QueryClient } from "@tanstack/react-query"
import { cleanup } from "@testing-library/react"
import { describe, expect, it, vi } from "vite-plus/test"

import { CLI } from "~/src/modules/_core/constants/cli"
import { licenseRow } from "~/src/modules/license/__test__/fixtures/license-row"
import { LICENSE } from "~/src/modules/license/license.constants"
import type { License } from "~/src/modules/license/license.types"
import { currentLicenseQuery } from "~/src/modules/license/use-cases/get-current-license"

import { busyMarkup } from "~/src/lib/testing/lib/skeleton"
import { createTestRouter, renderWithRouter } from "~/src/lib/testing/render/render"

import { AppPending } from "~/src/presentation/components/custom/app/app-pending"
import { AppLicensePending } from "~/src/presentation/components/custom/app/license/app-license-pending"
import { AppOverviewPending } from "~/src/presentation/components/custom/app/overview/app-overview-pending"

import { ROUTES } from "~/src/routes"
import { routeTree } from "~/src/routeTree.gen"

const CHECKOUT_ID = "4b1f1a63-6d4e-4c3f-9d8e-2f6a0b7c9d10"

const SELECTORS = {
  ACTIVATION: ".size-11.rounded-full",
  CARD: "[data-slot=card]",
  CHOSEN_TIER: "[class*='lg:grid-cols-[1fr_18rem]']",
  COMMAND: String.raw`.h-10\.5.rounded-md`,
  SECTION: "[data-section=included]",
  SETUP_STEP: ".size-6.rounded-full",
  STATUS_BADGE: "[data-slot=card-action]",
  SUPPORT_PERK: "[data-slot=card-content] > .grid > .items-start",
  TIER_COLUMN: "[class~='@container'] > .overflow-hidden > div",
  UPGRADE: "[class*='lg:grid-cols-[1fr_18rem]']",
} as const

vi.mock(import("~/src/presentation/components/custom/app/license/course-unlocks-pending"), () => ({
  CourseUnlocksPending: () => <div data-section="included" />,
}))

const renderAt = ({
  owned,
  path,
  ui,
}: {
  readonly owned?: License["select"]
} & { readonly path: string; readonly ui: ReactElement }) => {
  const queryClient = new QueryClient()
  queryClient.setQueryData(currentLicenseQuery.queryKey, { license: owned })

  return renderWithRouter({ queryClient, router: createTestRouter({ path, routeTree }), ui }).container
}

describe("license skeletons", () => {
  it.each([
    [ROUTES.APP.INDEX, AppOverviewPending],
    ["/pl-PL/app", AppOverviewPending],
    [ROUTES.APP.LICENSE, AppLicensePending],
    ["/uk-UA/app/license", AppLicensePending],
  ])("renders the skeleton of the page at %s", (path, Page) => {
    const page = busyMarkup(renderAt({ path, ui: <Page /> }))
    cleanup()
    const container = renderAt({ path, ui: <AppPending /> })

    expect(container.querySelectorAll('[aria-busy="true"]')).toHaveLength(1)
    expect(busyMarkup(container)).toBe(page)
  })

  it("mirrors the tier grid for an account without a license on the licence page", () => {
    const container = renderAt({ path: ROUTES.APP.LICENSE, ui: <AppLicensePending /> })

    expect(container.querySelectorAll(SELECTORS.TIER_COLUMN)).toHaveLength(LICENSE.TIERS.length)
    expect(container.querySelector(SELECTORS.CHOSEN_TIER)).toBeNull()
    expect(container.querySelector(SELECTORS.ACTIVATION)).toBeNull()
    expect(container.querySelector(SELECTORS.CARD)).toBeNull()
  })

  it("mirrors the pricing banner instead of the tier grid on the overview of an account without a license", () => {
    const container = renderAt({ path: ROUTES.APP.INDEX, ui: <AppOverviewPending /> })

    expect(container.querySelectorAll(SELECTORS.TIER_COLUMN)).toHaveLength(0)
    expect(container.querySelector(String.raw`[data-slot=card].lg\:col-span-3`)).not.toBeNull()
    expect(container.querySelectorAll(SELECTORS.COMMAND)).toHaveLength(0)
  })

  it.each([
    [ROUTES.APP.INDEX, AppOverviewPending],
    [ROUTES.APP.LICENSE, AppLicensePending],
  ])("adds the chosen tier and folds the tier grid away at %s", (path, Page) => {
    const container = renderAt({ path: `${path}?tier=${LICENSE.TIER.AGENCY}`, ui: <Page /> })

    expect(container.querySelector(SELECTORS.CHOSEN_TIER)).not.toBeNull()
    expect(container.querySelectorAll(SELECTORS.TIER_COLUMN)).toHaveLength(0)
  })

  it.each([
    [ROUTES.APP.INDEX, AppOverviewPending],
    [ROUTES.APP.LICENSE, AppLicensePending],
  ])("mirrors the upgrade card of a license owner who picks a tier at %s, and leaves it out once that upgrade is paid", (path, Page) => {
    expect(renderAt({ owned: licenseRow(), path, ui: <Page /> }).querySelector(SELECTORS.UPGRADE)).toBeNull()

    cleanup()

    expect(
      renderAt({ owned: licenseRow(), path: `${path}?tier=${LICENSE.TIER.AGENCY}`, ui: <Page /> }).querySelector(SELECTORS.UPGRADE),
    ).not.toBeNull()

    cleanup()
    const paid = renderAt({ owned: licenseRow(), path: `${path}?checkoutId=${CHECKOUT_ID}&tier=${LICENSE.TIER.AGENCY}`, ui: <Page /> })

    expect(paid.querySelector(SELECTORS.UPGRADE)).toBeNull()
  })

  it("ends the offer with the skeleton of the courses a licence unlocks on the licence page", () => {
    expect(renderAt({ path: ROUTES.APP.LICENSE, ui: <AppLicensePending /> }).querySelectorAll(SELECTORS.SECTION)).toHaveLength(1)

    cleanup()

    expect(
      renderAt({ owned: licenseRow(), path: ROUTES.APP.LICENSE, ui: <AppLicensePending /> }).querySelectorAll(SELECTORS.SECTION),
    ).toHaveLength(0)
  })

  it.each([
    [ROUTES.APP.INDEX, AppOverviewPending],
    [ROUTES.APP.LICENSE, AppLicensePending],
  ])("shows only the activation panel while a payment activates at %s", (path, Page) => {
    const container = renderAt({ path: `${path}?checkoutId=${CHECKOUT_ID}&tier=${LICENSE.TIER.CORE}`, ui: <Page /> })

    expect(container.querySelector(SELECTORS.ACTIVATION)).not.toBeNull()
    expect(container.querySelector(SELECTORS.CHOSEN_TIER)).toBeNull()
    expect(container.querySelectorAll(SELECTORS.TIER_COLUMN)).toHaveLength(0)
  })
})

describe("license skeletons of a license owner", () => {
  it("mirrors the license status card on the overview of a license owner", () => {
    const container = renderAt({ owned: licenseRow(), path: ROUTES.APP.INDEX, ui: <AppOverviewPending /> })

    expect(container.querySelector(SELECTORS.STATUS_BADGE)).not.toBeNull()
    expect(container.querySelectorAll(SELECTORS.TIER_COLUMN)).toHaveLength(0)
  })

  it("mirrors the quick start beside the licence of an active license on the overview, without the full steps", () => {
    const container = renderAt({ owned: licenseRow(), path: ROUTES.APP.INDEX, ui: <AppOverviewPending /> })

    expect(container.querySelectorAll(SELECTORS.COMMAND)).toHaveLength(1)
    expect(container.querySelectorAll(SELECTORS.SETUP_STEP)).toHaveLength(0)

    cleanup()
    const refunded = renderAt({
      owned: licenseRow({ status: LICENSE.STATUS.REFUNDED }),
      path: ROUTES.APP.INDEX,
      ui: <AppOverviewPending />,
    })

    expect(refunded.querySelectorAll(SELECTORS.COMMAND)).toHaveLength(0)
  })

  it.each([
    [LICENSE.TIER.CORE, 0],
    [LICENSE.TIER.COMPLETE, 1],
    [LICENSE.TIER.AGENCY, 2],
  ])("mirrors one support perk row per perk of an active %s license on the overview", (tier, rows) => {
    const container = renderAt({ owned: licenseRow({ tier }), path: ROUTES.APP.INDEX, ui: <AppOverviewPending /> })

    expect(container.querySelectorAll(SELECTORS.SUPPORT_PERK)).toHaveLength(rows)

    cleanup()
    const refunded = renderAt({
      owned: licenseRow({ status: LICENSE.STATUS.REFUNDED, tier }),
      path: ROUTES.APP.INDEX,
      ui: <AppOverviewPending />,
    })

    expect(refunded.querySelectorAll(SELECTORS.SUPPORT_PERK)).toHaveLength(0)
  })

  it.each([
    [ROUTES.APP.INDEX, AppOverviewPending],
    [ROUTES.APP.LICENSE, AppLicensePending],
  ])("mirrors the first steps under the activation panel once the payment has activated the license at %s", (path, Page) => {
    const container = renderAt({ owned: licenseRow(), path: `${path}?checkoutId=${CHECKOUT_ID}&tier=${LICENSE.TIER.CORE}`, ui: <Page /> })

    expect(container.querySelector(SELECTORS.ACTIVATION)).not.toBeNull()
    expect(container.querySelectorAll(SELECTORS.SETUP_STEP)).toHaveLength(CLI.SETUP_LINES.length + 2)
  })

  it.each([
    [ROUTES.APP.INDEX, AppOverviewPending],
    [ROUTES.APP.LICENSE, AppLicensePending],
  ])("leaves the first steps out while an upgrade activates at %s, as the page does", (path, Page) => {
    const container = renderAt({ owned: licenseRow(), path: `${path}?checkoutId=${CHECKOUT_ID}&tier=${LICENSE.TIER.AGENCY}`, ui: <Page /> })

    expect(container.querySelector(SELECTORS.ACTIVATION)).not.toBeNull()
    expect(container.querySelectorAll(SELECTORS.SETUP_STEP)).toHaveLength(0)
  })

  it("mirrors the key and every command on the license page of an active license, and none on a refunded one", () => {
    const container = renderAt({ owned: licenseRow(), path: ROUTES.APP.LICENSE, ui: <AppLicensePending /> })

    expect(container.querySelectorAll(SELECTORS.COMMAND)).toHaveLength(CLI.KEY_LINES.length + 1)

    cleanup()
    const refunded = renderAt({
      owned: licenseRow({ status: LICENSE.STATUS.REFUNDED }),
      path: ROUTES.APP.LICENSE,
      ui: <AppLicensePending />,
    })

    expect(refunded.querySelectorAll(SELECTORS.COMMAND)).toHaveLength(0)
    expect(refunded.querySelectorAll(SELECTORS.CARD)).toHaveLength(2)
  })

  it("mirrors the key, details, machine, setup, command and withdrawal cards on the license page of a license owner", () => {
    const container = renderAt({ owned: licenseRow(), path: ROUTES.APP.LICENSE, ui: <AppLicensePending /> })

    expect(container.querySelectorAll(SELECTORS.CARD)).toHaveLength(6)
    expect(container.querySelectorAll(SELECTORS.TIER_COLUMN)).toHaveLength(0)
  })

  it("leaves the machine card out until the key exists and keeps the offer next to a refunded license", () => {
    const container = renderAt({
      owned: licenseRow({ polarLicenseKeyId: null, status: LICENSE.STATUS.REVOKED }),
      path: ROUTES.APP.LICENSE,
      ui: <AppLicensePending />,
    })

    expect(container.querySelectorAll(SELECTORS.CARD)).toHaveLength(2)
    expect(container.querySelectorAll(SELECTORS.TIER_COLUMN)).toHaveLength(LICENSE.TIERS.length)
  })
})
