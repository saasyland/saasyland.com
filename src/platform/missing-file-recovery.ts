import { pageLeavingScript } from "~/src/platform/page-leaving"
import { BUILD_FILES_PATH_PREFIX, MISSING_FILE_RECOVERY_RETRIES, MISSING_FILE_RECOVERY_RETRY_DELAY_MS } from "~/src/platform/static-files"

import { toScriptJson } from "~/src/lib/script-json"

export interface MissingFileRecovery {
  readonly keyPrefix: string
  readonly retries: number
  readonly retryDelay: number
  readonly scripts: string
  readonly stylesheets: string
}

export const MISSING_FILE_RECOVERY: MissingFileRecovery = {
  keyPrefix: "missing-file-recovery:",
  retries: MISSING_FILE_RECOVERY_RETRIES,
  retryDelay: MISSING_FILE_RECOVERY_RETRY_DELAY_MS,
  scripts: `script[type="module"][src^="${BUILD_FILES_PATH_PREFIX}"]`,
  stylesheets: `link[rel="stylesheet"][data-precedence][href^="${BUILD_FILES_PATH_PREFIX}"]`,
}

export const recoverMissingFiles = ({ keyPrefix, retries, retryDelay, scripts, stylesheets }: MissingFileRecovery): void => {
  let pending = 0
  let recovered = false

  const settle = (found: boolean): void => {
    pending -= 1
    recovered ||= found
    if (pending === 0 && recovered && globalThis.pageIsLeaving !== true) {
      location.reload()
    }
  }

  const refetch = async (url: string, attemptsLeft: number): Promise<void> => {
    const { ok, type } = await fetch(url, { cache: "reload" }).catch(() => Response.error())
    if (type === "error" || ok || attemptsLeft === 0) {
      settle(ok)

      return
    }

    setTimeout(() => {
      void refetch(url, attemptsLeft - 1)
    }, retryDelay)
  }

  const claim = (url: string): boolean => {
    try {
      if (sessionStorage.getItem(keyPrefix + url) !== null) {
        return false
      }

      sessionStorage.setItem(keyPrefix + url, url)

      return true
    } catch {
      return false
    }
  }

  const recover = (url: string): void => {
    if (claim(url)) {
      pending += 1
      void refetch(url, retries)
    }
  }

  addEventListener(
    "error",
    ({ target }) => {
      if (globalThis.pageIsLeaving === true) {
        return
      }

      if (target instanceof HTMLScriptElement && target.matches(scripts)) {
        recover(target.src)
      }

      if (target instanceof HTMLLinkElement && target.matches(stylesheets)) {
        recover(target.href)
      }
    },
    true,
  )

  for (const stylesheet of document.querySelectorAll<HTMLLinkElement>(stylesheets)) {
    if ((stylesheet.sheet?.cssRules.length ?? 0) === 0) {
      recover(stylesheet.href)
    }
  }
}

export const missingFileRecoveryScript = (): string =>
  `${pageLeavingScript()};(${recoverMissingFiles.toString()})(${toScriptJson(MISSING_FILE_RECOVERY)})`
