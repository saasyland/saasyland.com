import { useEffect, useState } from "react"

import { watchScrollDirection } from "~/src/lib/browser/scroll-direction"

export const useIsScrollingUp = (): boolean => {
  const [isScrollingUp, setIsScrollingUp] = useState(false)

  useEffect(() => watchScrollDirection(setIsScrollingUp), [])

  return isScrollingUp
}
