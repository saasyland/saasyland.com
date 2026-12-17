import { useEffect, useState } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"

import { LICENSE_KEY_WAIT_MS } from "~/src/modules/license/license.constants"
import { licenseKeySetupQuery } from "~/src/modules/license/use-cases/get-current-license-key"

export const useLicenseKey = () => {
  const [hasWaited, setHasWaited] = useState(false)

  useEffect(() => {
    const timeoutId = globalThis.setTimeout(() => {
      setHasWaited(true)
    }, LICENSE_KEY_WAIT_MS)

    return () => {
      globalThis.clearTimeout(timeoutId)
    }
  }, [])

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
