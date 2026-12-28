import { useEffect, useState } from "react"

export const useDeadline = (milliseconds: number): boolean => {
  const [hasPassed, setHasPassed] = useState(false)

  useEffect(() => {
    const timeoutId = globalThis.setTimeout(() => {
      setHasPassed(true)
    }, milliseconds)

    return () => {
      globalThis.clearTimeout(timeoutId)
    }
  }, [milliseconds])

  return hasPassed
}
