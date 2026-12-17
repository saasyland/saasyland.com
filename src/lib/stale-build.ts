import { isModuleNotFoundError } from "@tanstack/router-core"

import { WEB_STORAGE } from "~/src/modules/_core/constants/web-storage"

import { withWebStorage } from "~/src/lib/web-storage"

const PRELOAD_ERROR_EVENT = "vite:preloadError"

const LEAVE_EVENT = "beforeunload"

const RESTORE_EVENT = "pageshow"

const STAY_EVENTS = [RESTORE_EVENT, "pointerdown", "keydown"] as const

const RELOAD_KEY_PREFIX = "stale-build-reload:"

const ENTRY_SCRIPT = 'script[type="module"][src]'

const preloadErrors = new WeakSet<Error>()

let isLeaving = false

const rememberPreloadError = ({ payload }: VitePreloadErrorEvent): void => {
  preloadErrors.add(payload)
}

const leave = (): void => {
  isLeaving = true
}

const showsVisitorStayed = (event: Event): boolean => event.type !== RESTORE_EVENT || ("persisted" in event && event.persisted === true)

const stay = (event: Event): void => {
  if (showsVisitorStayed(event)) {
    isLeaving = false
  }
}

export const listenForStaleBuilds = (): (() => void) => {
  const listening = new AbortController()
  const { signal } = listening
  globalThis.addEventListener(PRELOAD_ERROR_EVENT, rememberPreloadError, { signal })
  globalThis.addEventListener(LEAVE_EVENT, leave, { signal })
  for (const event of STAY_EVENTS) {
    globalThis.addEventListener(event, stay, { capture: true, signal })
  }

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

  if (!isLeaving) {
    run()

    return stopWaiting
  }

  for (const event of STAY_EVENTS) {
    globalThis.addEventListener(
      event,
      (stayed) => {
        if (showsVisitorStayed(stayed)) {
          stopWaiting()
          run()
        }
      },
      { capture: true, signal: waiting.signal },
    )
  }

  return stopWaiting
}

const runningBuild = (): string => document.querySelector<HTMLScriptElement>(ENTRY_SCRIPT)?.src ?? ""

export const claimReload = (destination: string): boolean => {
  const key = `${RELOAD_KEY_PREFIX}${destination}`
  const build = runningBuild()

  return withWebStorage(
    WEB_STORAGE.SESSION,
    (area) => {
      if (area.getItem(key) === build) {
        return false
      }

      area.setItem(key, build)

      return true
    },
    false,
  )
}
