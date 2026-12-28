import { useSyncExternalStore } from "react"

const subscribeToConnection = (onChange: () => void): (() => void) => {
  globalThis.addEventListener("offline", onChange)
  globalThis.addEventListener("online", onChange)

  return () => {
    globalThis.removeEventListener("offline", onChange)
    globalThis.removeEventListener("online", onChange)
  }
}

const isBrowserOffline = (): boolean => !navigator.onLine

const isServerOffline = (): boolean => false

export const useIsOffline = (): boolean => useSyncExternalStore(subscribeToConnection, isBrowserOffline, isServerOffline)
