import { isModuleNotFoundError } from "@tanstack/router-core"

import { PAGE_LEAVING, isPageLeaving } from "~/src/platform/page-leaving"

import { WEB_STORAGE } from "~/src/modules/_core/constants/web-storage"

import { withWebStorage } from "~/src/lib/web-storage"

const PRELOAD_ERROR_EVENT = "vite:preloadError"

const RELOAD_KEY_PREFIX = "stale-build-reload:"

const ENTRY_SCRIPT = 'script[type="module"][src]'

const preloadErrors = new WeakSet<Error>()

const rememberPreloadError = ({ payload }: VitePreloadErrorEvent): void => {
  preloadErrors.add(payload)
}

export const listenForStaleBuilds = (): (() => void) => {
  const listening = new AbortController()
  globalThis.addEventListener(PRELOAD_ERROR_EVENT, rememberPreloadError, { signal: listening.signal })

  return () => {
    listening.abort()
  }
}

export const isStaleBuildError = (error: unknown): boolean =>
  isModuleNotFoundError(error) || (error instanceof Error && preloadErrors.has(error))

export const whenPageStays = (run: () => void): (() => void) => {
  const waiting = new AbortController()
  const stopWaiting = (): void => {
    waiting.abort()
  }

  if (isPageLeaving()) {
    for (const event of PAGE_LEAVING.stayEvents) {
      globalThis.addEventListener(
        event,
        () => {
          if (isPageLeaving()) {
            return
          }

          stopWaiting()
          run()
        },
        { capture: true, signal: waiting.signal },
      )
    }

    return stopWaiting
  }

  run()

  return stopWaiting
}

const runningBuild = (): string => document.querySelector<HTMLScriptElement>(ENTRY_SCRIPT)?.src ?? ""

export const claimReload = (destination: string): boolean => {
  const key = `${RELOAD_KEY_PREFIX}${destination}`
  const build = runningBuild()

  return withWebStorage({
    read: (area) => {
      if (area.getItem(key) === build) {
        return false
      }

      area.setItem(key, build)

      return true
    },

    storage: WEB_STORAGE.SESSION,
    unavailable: false,
  })
}
