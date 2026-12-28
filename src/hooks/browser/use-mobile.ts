import { useMediaQuery } from "~/src/hooks/browser/use-media-query"

const MOBILE_BREAKPOINT = 768

export const useIsMobile = (): boolean => useMediaQuery(`(max-width: ${MOBILE_BREAKPOINT - 1}px)`)
