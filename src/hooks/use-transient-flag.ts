import { useEffect, useState } from "react"

export const useTransientFlag = (milliseconds: number): readonly [boolean, () => void, () => void] => {
  const [raised, setRaised] = useState(false)

  useEffect(() => {
    if (!raised) {
      return
    }

    const timeoutId = globalThis.setTimeout(() => {
      setRaised(false)
    }, milliseconds)

    return () => {
      globalThis.clearTimeout(timeoutId)
    }
  }, [raised, milliseconds])

  return [
    raised,
    () => {
      setRaised(true)
    },
    () => {
      setRaised(false)
    },
  ]
}
