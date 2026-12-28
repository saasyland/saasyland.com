import { QueryClient } from "@tanstack/react-query"
import { describe, expect, it, vi } from "vite-plus/test"

import { licenseRow } from "~/src/modules/license/__test__/fixtures/license-row"
import { currentLicenseQuery } from "~/src/modules/license/use-cases/get-current-license"
import { loadLicenseSummary } from "~/src/modules/license/use-cases/load-license-summary"

describe(loadLicenseSummary, () => {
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
