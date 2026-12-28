import { useState } from "react"

import { useDebouncedCallback } from "~/src/hooks/browser/use-debounced-callback"

const CONFIRMATION_MS = 2000

export const useCopied = () => {
  const [hasCopied, setHasCopied] = useState(false)
  const later = useDebouncedCallback({ delay: CONFIRMATION_MS, onSettled: setHasCopied })

  return {
    hasCopied,

    hideCopied: () => {
      later.cancel()
      setHasCopied(false)
    },

    showCopied: () => {
      setHasCopied(true)
      later.schedule(false)
    },
  }
}
