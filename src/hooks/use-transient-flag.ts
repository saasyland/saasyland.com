import { useState } from "react"

import { useDebouncedCallback } from "~/src/hooks/use-debounced-callback"

export const useTransientFlag = (milliseconds: number): readonly [boolean, () => void, () => void] => {
  const [raised, setRaised] = useState(false)
  const later = useDebouncedCallback({ callback: setRaised, delay: milliseconds })

  return [
    raised,
    () => {
      setRaised(true)
      later.schedule(false)
    },
    () => {
      later.cancel()
      setRaised(false)
    },
  ]
}
