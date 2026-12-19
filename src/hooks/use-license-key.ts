import { useSuspenseQuery } from "@tanstack/react-query"

import { LICENSE_KEY_WAIT_MS } from "~/src/modules/license/license.constants"
import { licenseKeySetupQuery } from "~/src/modules/license/use-cases/get-current-license-key"

import { useDeadline } from "~/src/hooks/use-deadline"

export const useLicenseKey = () => {
  const hasWaited = useDeadline(LICENSE_KEY_WAIT_MS)

  const { data, isRefetching, refetch } = useSuspenseQuery({ ...licenseKeySetupQuery, ...(hasWaited ? { refetchInterval: false } : {}) })

  return {
    isDelayed: hasWaited && data.key === null,
    isRefetching,
    key: data.key,

    retry: () => {
      void refetch()
    },
  }
}
