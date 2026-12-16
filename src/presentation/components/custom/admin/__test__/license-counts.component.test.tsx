import { screen, within } from "@testing-library/react"
import { describe, expect, it } from "vite-plus/test"

import { createTestRouter, renderWithRouter } from "~/src/platform/testing/lib/render"
import { busyMarkup, markupOf } from "~/src/platform/testing/lib/skeleton"

import { LICENSE_STATUS, LICENSE_TIER, type LicenseStatus, type LicenseTier } from "~/src/modules/license/license.constants"
import type { License } from "~/src/modules/license/license.types"
import { licenseCountsQuery } from "~/src/modules/license/use-cases/get-license-counts"

import { adminQueryClient, renderAdmin } from "~/src/presentation/components/custom/admin/__test__/fixtures"
import { AdminDashboardPending } from "~/src/presentation/components/custom/admin/auth-pending"
import { LicenseCounts } from "~/src/presentation/components/custom/admin/license/license-counts"
import { LicenseCountsPending } from "~/src/presentation/components/custom/admin/license/license-counts-pending"

import pricingMessages from "~/messages/en-US/components.custom.pricing.json"
import dashboardMessages from "~/messages/en-US/dashboard.license.json"

const labels = dashboardMessages.licenses

const licenseCount = (tier: LicenseTier, counts: Partial<Pick<License["licenseCount"], LicenseStatus>> = {}): License["licenseCount"] => ({
  [LICENSE_STATUS.ACTIVE]: 0,
  [LICENSE_STATUS.REFUNDED]: 0,
  [LICENSE_STATUS.REVOKED]: 0,
  ...counts,
  id: tier,
  tier,
})

const renderPanel = (rows: readonly License["licenseCount"][]) => {
  const queryClient = adminQueryClient()
  queryClient.setQueryData(licenseCountsQuery.queryKey, { rows: [...rows] })

  return renderAdmin(<LicenseCounts />, { queryClient })
}

const tiers = (): string[] =>
  within(screen.getByRole("list", { name: labels.title }))
    .getAllByRole("listitem")
    .map((tier) => tier.textContent)

describe("licences by tier", () => {
  it("lists each tier by its name with its active, revoked and refunded licences", () => {
    renderPanel([
      licenseCount(LICENSE_TIER.CORE, { active: 1250, refunded: 7, revoked: 2 }),
      licenseCount(LICENSE_TIER.COMPLETE, { active: 40, refunded: 1 }),
      licenseCount(LICENSE_TIER.AGENCY, { active: 3, revoked: 1 }),
    ])

    expect(screen.getByRole("heading", { level: 2, name: labels.title })).toBeVisible()
    expect(screen.getByText(labels.description)).toBeVisible()
    const { active, refunded, revoked } = labels.status
    expect(tiers()).toStrictEqual([
      `${pricingMessages.tiers.core.name}${active}1,250${revoked}2${refunded}7`,
      `${pricingMessages.tiers.complete.name}${active}40${revoked}0${refunded}1`,
      `${pricingMessages.tiers.agency.name}${active}3${revoked}1${refunded}0`,
    ])
  })

  it("shows every tier with zero licences before the first sale", () => {
    renderPanel([licenseCount(LICENSE_TIER.CORE), licenseCount(LICENSE_TIER.COMPLETE), licenseCount(LICENSE_TIER.AGENCY)])

    expect(screen.getAllByRole("definition").map((count) => count.textContent)).toStrictEqual(Array.from({ length: 9 }, () => "0"))
  })

  it("draws its skeleton among the dashboard's pending panels", () => {
    const { container } = renderWithRouter(<AdminDashboardPending />, {
      queryClient: adminQueryClient(),
      router: createTestRouter("/admin"),
    })

    expect(busyMarkup(container)).toContain(markupOf(<LicenseCountsPending />))
  })
})
