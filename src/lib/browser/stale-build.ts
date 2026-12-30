import { type ErrorComponentProps, isModuleNotFoundError } from "@tanstack/router-core"

import { PAGE_TRANSITIONS } from "~/src/modules/_core/constants/page-transitions"
import { STORAGE } from "~/src/modules/_core/constants/storage"

import { isPageLeaving } from "~/src/lib/browser/page-leaving"
import { withWebStorage } from "~/src/lib/browser/web-storage"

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

export const isStaleBuildError = (error: ErrorComponentProps["error"]): boolean =>
  isModuleNotFoundError(error) || (error instanceof Error && preloadErrors.has(error))

export const whenPageStays = (run: () => void): (() => void) => {
  const waiting = new AbortController()
  const runWhenStaying = (): void => {
    if (isPageLeaving()) {
      return
    }

    waiting.abort()
    run()
  }

  for (const event of [PAGE_TRANSITIONS.LEAVING.returnEvent, ...PAGE_TRANSITIONS.LEAVING.stayEvents]) {
    globalThis.addEventListener(event, runWhenStaying, { capture: true, signal: waiting.signal })
  }

  runWhenStaying()

  return () => {
    waiting.abort()
  }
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

    storage: STORAGE.SESSION,
    unavailable: false,
  })
}
