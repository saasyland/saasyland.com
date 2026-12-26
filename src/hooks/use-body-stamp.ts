import { useCallback, useSyncExternalStore } from "react"

import { readBodyStamp, subscribeToBodyStamp } from "~/src/lib/browser/body-stamp"

export const useBodyStamp = (attribute: string): string => {
  const subscribe = useCallback((onChange: () => void) => subscribeToBodyStamp({ attribute, onChange }), [attribute])
  const readStamp = (): string => readBodyStamp(attribute)

  return useSyncExternalStore(subscribe, readStamp, readStamp)
}
