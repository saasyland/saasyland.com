import type { ReactElement } from "react"

import { QueryClient } from "@tanstack/react-query"
import { cleanup } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { JSON_NULL } from "~/src/platform/testing/lib/json-null"
import { createTestRouter, renderWithRouter } from "~/src/platform/testing/lib/render"
import { busyMarkup } from "~/src/platform/testing/lib/skeleton"

import { licenseRow } from "~/src/modules/license/__test__/fixtures/license-row"
import { LICENSE_STATUS, LICENSE_TIER, LICENSE_TIERS } from "~/src/modules/license/license.constants"
import type { License } from "~/src/modules/license/license.types"
import { currentLicenseQuery } from "~/src/modules/license/use-cases/get-current-license"

import { CLI_KEY_LINES, CLI_SETUP_LINES } from "~/src/data/cli"

import { AppPending } from "~/src/presentation/components/custom/app/app-pending"
import { AppOverviewPending } from "~/src/presentation/components/custom/app/auth-pending"
import { AppLicensePending } from "~/src/presentation/components/custom/app/license-pending"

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

vi.mock(import("~/src/presentation/components/custom/app/courses-pending"), () => ({
  CourseUnlocksPending: () => <div data-section="included" />,
}))

interface Cache {
  readonly owned?: License["select"]
}

const renderAt = ({ owned, path, ui }: Cache & { readonly path: string; readonly ui: ReactElement }) => {
  const queryClient = new QueryClient()
  queryClient.setQueryData(currentLicenseQuery.queryKey, { license: owned })

  return renderWithRouter({ queryClient, router: createTestRouter({ path, routeTree }), ui }).container
}

afterEach(cleanup)

describe("license skeletons", () => {
  it.each([
    ["/app", AppOverviewPending],
    ["/pl-PL/app", AppOverviewPending],
    ["/app/license", AppLicensePending],
    ["/uk-UA/app/license", AppLicensePending],
  ])("renders the skeleton of the page at %s", (path, Page) => {
    const page = busyMarkup(renderAt({ path, ui: <Page /> }))
    cleanup()
    const container = renderAt({ path, ui: <AppPending /> })

    expect(container.querySelectorAll('[aria-busy="true"]')).toHaveLength(1)
    expect(busyMarkup(container)).toBe(page)
  })

  it("mirrors the tier grid for an account without a license on the licence page", () => {
    const container = renderAt({ path: "/app/license", ui: <AppLicensePending /> })

    expect(container.querySelectorAll(SELECTORS.TIER_COLUMN)).toHaveLength(LICENSE_TIERS.length)
    expect(container.querySelector(SELECTORS.CHOSEN_TIER)).toBeNull()
    expect(container.querySelector(SELECTORS.ACTIVATION)).toBeNull()
    expect(container.querySelector(SELECTORS.CARD)).toBeNull()
  })

  it("mirrors the pricing banner instead of the tier grid on the overview of an account without a license", () => {
    const container = renderAt({ path: "/app", ui: <AppOverviewPending /> })

    expect(container.querySelectorAll(SELECTORS.TIER_COLUMN)).toHaveLength(0)
    expect(container.querySelector(String.raw`[data-slot=card].lg\:col-span-3`)).not.toBeNull()
    expect(container.querySelectorAll(SELECTORS.COMMAND)).toHaveLength(0)
  })

  it.each([
    ["/app", AppOverviewPending],
    ["/app/license", AppLicensePending],
  ])("adds the chosen tier and folds the tier grid away at %s", (path, Page) => {
    const container = renderAt({ path: `${path}?tier=${LICENSE_TIER.AGENCY}`, ui: <Page /> })

    expect(container.querySelector(SELECTORS.CHOSEN_TIER)).not.toBeNull()
    expect(container.querySelectorAll(SELECTORS.TIER_COLUMN)).toHaveLength(0)
  })

  it.each([
    ["/app", AppOverviewPending],
    ["/app/license", AppLicensePending],
  ])("mirrors the upgrade card of a license owner who picks a tier at %s, and leaves it out once that upgrade is paid", (path, Page) => {
    expect(renderAt({ owned: licenseRow(), path, ui: <Page /> }).querySelector(SELECTORS.UPGRADE)).toBeNull()
    cleanup()
    expect(
      renderAt({ owned: licenseRow(), path: `${path}?tier=${LICENSE_TIER.AGENCY}`, ui: <Page /> }).querySelector(SELECTORS.UPGRADE),
    ).not.toBeNull()
    cleanup()
    const paid = renderAt({ owned: licenseRow(), path: `${path}?checkoutId=${CHECKOUT_ID}&tier=${LICENSE_TIER.AGENCY}`, ui: <Page /> })
    expect(paid.querySelector(SELECTORS.UPGRADE)).toBeNull()
  })

  it("ends the offer with the skeleton of the courses a licence unlocks on the licence page", () => {
    expect(renderAt({ path: "/app/license", ui: <AppLicensePending /> }).querySelectorAll(SELECTORS.SECTION)).toHaveLength(1)
    cleanup()
    expect(
      renderAt({ owned: licenseRow(), path: "/app/license", ui: <AppLicensePending /> }).querySelectorAll(SELECTORS.SECTION),
    ).toHaveLength(0)
  })

  it.each([
    ["/app", AppOverviewPending],
    ["/app/license", AppLicensePending],
  ])("shows only the activation panel while a payment activates at %s", (path, Page) => {
    const container = renderAt({ path: `${path}?checkoutId=${CHECKOUT_ID}&tier=${LICENSE_TIER.CORE}`, ui: <Page /> })

    expect(container.querySelector(SELECTORS.ACTIVATION)).not.toBeNull()
    expect(container.querySelector(SELECTORS.CHOSEN_TIER)).toBeNull()
    expect(container.querySelectorAll(SELECTORS.TIER_COLUMN)).toHaveLength(0)
  })
})

describe("license skeletons of a license owner", () => {
  it("mirrors the license status card on the overview of a license owner", () => {
    const container = renderAt({ owned: licenseRow(), path: "/app", ui: <AppOverviewPending /> })

    expect(container.querySelector(SELECTORS.STATUS_BADGE)).not.toBeNull()
    expect(container.querySelectorAll(SELECTORS.TIER_COLUMN)).toHaveLength(0)
  })

  it("mirrors the quick start beside the licence of an active license on the overview, without the full steps", () => {
    const container = renderAt({ owned: licenseRow(), path: "/app", ui: <AppOverviewPending /> })

    expect(container.querySelectorAll(SELECTORS.COMMAND)).toHaveLength(1)
    expect(container.querySelectorAll(SELECTORS.SETUP_STEP)).toHaveLength(0)
    cleanup()
    const refunded = renderAt({ owned: licenseRow({ status: LICENSE_STATUS.REFUNDED }), path: "/app", ui: <AppOverviewPending /> })
    expect(refunded.querySelectorAll(SELECTORS.COMMAND)).toHaveLength(0)
  })

  it.each([
    [LICENSE_TIER.CORE, 0],
    [LICENSE_TIER.COMPLETE, 1],
    [LICENSE_TIER.AGENCY, 2],
  ])("mirrors one support perk row per perk of an active %s license on the overview", (tier, rows) => {
    const container = renderAt({ owned: licenseRow({ tier }), path: "/app", ui: <AppOverviewPending /> })

    expect(container.querySelectorAll(SELECTORS.SUPPORT_PERK)).toHaveLength(rows)
    cleanup()
    const refunded = renderAt({ owned: licenseRow({ status: LICENSE_STATUS.REFUNDED, tier }), path: "/app", ui: <AppOverviewPending /> })
    expect(refunded.querySelectorAll(SELECTORS.SUPPORT_PERK)).toHaveLength(0)
  })

  it.each([
    ["/app", AppOverviewPending],
    ["/app/license", AppLicensePending],
  ])("mirrors the first steps under the activation panel once the payment has activated the license at %s", (path, Page) => {
    const container = renderAt({ owned: licenseRow(), path: `${path}?checkoutId=${CHECKOUT_ID}&tier=${LICENSE_TIER.CORE}`, ui: <Page /> })

    expect(container.querySelector(SELECTORS.ACTIVATION)).not.toBeNull()
    expect(container.querySelectorAll(SELECTORS.SETUP_STEP)).toHaveLength(CLI_SETUP_LINES.length + 2)
  })

  it.each([
    ["/app", AppOverviewPending],
    ["/app/license", AppLicensePending],
  ])("leaves the first steps out while an upgrade activates at %s, as the page does", (path, Page) => {
    const container = renderAt({ owned: licenseRow(), path: `${path}?checkoutId=${CHECKOUT_ID}&tier=${LICENSE_TIER.AGENCY}`, ui: <Page /> })

    expect(container.querySelector(SELECTORS.ACTIVATION)).not.toBeNull()
    expect(container.querySelectorAll(SELECTORS.SETUP_STEP)).toHaveLength(0)
  })

  it("mirrors the key and every command on the license page of an active license, and none on a refunded one", () => {
    const container = renderAt({ owned: licenseRow(), path: "/app/license", ui: <AppLicensePending /> })

    expect(container.querySelectorAll(SELECTORS.COMMAND)).toHaveLength(CLI_KEY_LINES.length + 1)
    cleanup()
    const refunded = renderAt({ owned: licenseRow({ status: LICENSE_STATUS.REFUNDED }), path: "/app/license", ui: <AppLicensePending /> })
    expect(refunded.querySelectorAll(SELECTORS.COMMAND)).toHaveLength(0)
    expect(refunded.querySelectorAll(SELECTORS.CARD)).toHaveLength(2)
  })

  it("mirrors the key, details, machine, setup, command and withdrawal cards on the license page of a license owner", () => {
    const container = renderAt({ owned: licenseRow(), path: "/app/license", ui: <AppLicensePending /> })

    expect(container.querySelectorAll(SELECTORS.CARD)).toHaveLength(6)
    expect(container.querySelectorAll(SELECTORS.TIER_COLUMN)).toHaveLength(0)
  })

  it("leaves the machine card out until the key exists and keeps the offer next to a refunded license", () => {
    const container = renderAt({
      owned: licenseRow({ polarLicenseKeyId: JSON_NULL, status: LICENSE_STATUS.REVOKED }),
      path: "/app/license",
      ui: <AppLicensePending />,
    })

    expect(container.querySelectorAll(SELECTORS.CARD)).toHaveLength(2)
    expect(container.querySelectorAll(SELECTORS.TIER_COLUMN)).toHaveLength(LICENSE_TIERS.length)
  })
})
