import { QueryClient } from "@tanstack/react-query"
import { expect, it, vi } from "vite-plus/test"

import { licenseRow } from "~/src/modules/license/__test__/fixtures/license-row"
import { currentLicenseQuery } from "~/src/modules/license/use-cases/get-current-license"
import { currentLicenseKeyQuery } from "~/src/modules/license/use-cases/get-current-license-key"

import { loadLicenseOverview } from "~/src/lib/license-overview"

it("loads the licence summary and the licence key together", async () => {
  const queryClient = new QueryClient()
  const query = vi.spyOn(queryClient, "query")
  queryClient.setQueryData(currentLicenseQuery.queryKey, { license: licenseRow({ polarLicenseKeyId: null }) })
  queryClient.setQueryData(currentLicenseKeyQuery.queryKey, { key: "key" })

  await loadLicenseOverview({ queryClient })

  expect(query.mock.calls.map(([options]) => options.queryKey)).toStrictEqual([
    currentLicenseQuery.queryKey,
    currentLicenseKeyQuery.queryKey,
  ])
})
