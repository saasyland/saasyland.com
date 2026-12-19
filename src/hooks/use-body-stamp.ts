import { useSyncExternalStore } from "react"

import { noop } from "@tanstack/react-query"

import { readBodyStamp } from "~/src/lib/body-stamp"

const subscribeToStamp = (): (() => void) => noop

export const useBodyStamp = (attribute: string): string => {
  const readStamp = (): string => readBodyStamp(attribute)

  return useSyncExternalStore(subscribeToStamp, readStamp, readStamp)
}
