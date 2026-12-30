import { useSyncExternalStore } from "react"

import { isPageScrollingUp, watchScrollDirection } from "~/src/lib/browser/scroll-direction"

export const useIsScrollingUp = (): boolean => useSyncExternalStore(watchScrollDirection, isPageScrollingUp, () => false)
