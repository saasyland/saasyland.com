import { useSyncExternalStore } from "react"

import { readBodyStamp, subscribeToBodyStamps } from "~/src/lib/body-stamp"

export const useBodyStamp = (attribute: string): string => {
  const readStamp = (): string => readBodyStamp(attribute)

  return useSyncExternalStore(subscribeToBodyStamps, readStamp, readStamp)
}
