import { STATIC_FILES } from "~/src/modules/_core/constants/static-files"

import { toScriptJson } from "~/src/lib/encoding/script-json"

export const recoverMissingFiles = ({
  keyPrefix,
  retries,
  retryDelay,
  scripts,
  stylesheets,
}: typeof STATIC_FILES.MISSING_FILE_RECOVERY): void => {
  let pending = 0
  let recovered = false

  const settle = (found: boolean): void => {
    pending -= 1
    recovered ||= found
    if (pending === 0 && recovered && !globalThis.pageIsLeaving) {
      location.reload()
    }
  }

  const refetch = async ({ attemptsLeft, url }: { readonly attemptsLeft: number; readonly url: string }): Promise<void> => {
    const [answer] = await Promise.allSettled([fetch(url, { cache: "reload" })])

    const found = answer.status === "fulfilled" && answer.value.ok
    if (answer.status === "rejected" || found || attemptsLeft === 0) {
      settle(found)

      return
    }

    setTimeout(() => {
      void refetch({ attemptsLeft: attemptsLeft - 1, url })
    }, retryDelay)
  }

  const recover = (url: string): void => {
    if (sessionStorage.getItem(keyPrefix + url) === url) {
      return
    }

    sessionStorage.setItem(keyPrefix + url, url)
    pending += 1
    void refetch({ attemptsLeft: retries, url })
  }

  addEventListener(
    "error",
    ({ target }) => {
      if (globalThis.pageIsLeaving) {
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

  const emptyStylesheets = [...document.querySelectorAll<HTMLLinkElement>(stylesheets)].filter(
    ({ sheet }) => (sheet?.cssRules.length ?? 0) === 0,
  )
  for (const { href } of emptyStylesheets) {
    recover(href)
  }
}

export const missingFileRecoveryScript = (): string =>
  `(${recoverMissingFiles.toString()})(${toScriptJson(STATIC_FILES.MISSING_FILE_RECOVERY)})`
