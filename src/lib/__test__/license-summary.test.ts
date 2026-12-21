import { QueryClient } from "@tanstack/react-query"
import { describe, expect, it, vi } from "vite-plus/test"

import { licenseRow } from "~/src/modules/license/__test__/fixtures/license-row"
import { LICENSE_KEY_PENDING, LICENSE_STATUS } from "~/src/modules/license/license.constants"
import { currentLicenseQuery } from "~/src/modules/license/use-cases/get-current-license"

import { hasIssuedKey, licenseSummaryStatus, loadLicenseSummary } from "~/src/lib/license-summary"

describe("hasIssuedKey", () => {
  it("holds for an active licence with a Polar key and for nothing else", () => {
    expect(hasIssuedKey(licenseRow())).toBe(true)
    expect(hasIssuedKey(licenseRow({ polarLicenseKeyId: null }))).toBe(false)
    expect(hasIssuedKey(licenseRow({ status: LICENSE_STATUS.REVOKED }))).toBe(false)
    expect(hasIssuedKey()).toBe(false)
  })
})

describe("licenseSummaryStatus", () => {
  it("gives an active licence without a key the pending status and every other licence its own", () => {
    expect(licenseSummaryStatus(licenseRow())).toBe(LICENSE_STATUS.ACTIVE)
    expect(licenseSummaryStatus(licenseRow({ polarLicenseKeyId: null }))).toBe(LICENSE_KEY_PENDING)
    expect(licenseSummaryStatus(licenseRow({ status: LICENSE_STATUS.REFUNDED }))).toBe(LICENSE_STATUS.REFUNDED)
  })
})

describe("loadLicenseSummary", () => {
  it("loads the licence and starts loading the machines only once a key is issued", async () => {
    const queryClient = new QueryClient()
    const query = vi.spyOn(queryClient, "query")
    queryClient.setQueryData(currentLicenseQuery.queryKey, { license: licenseRow({ polarLicenseKeyId: null }) })
    await loadLicenseSummary({ queryClient })

    expect(query).toHaveBeenCalledOnce()

    queryClient.setQueryData(currentLicenseQuery.queryKey, { license: licenseRow() })
    await loadLicenseSummary({ queryClient })

    expect(query).toHaveBeenCalledTimes(3)
  })
})
