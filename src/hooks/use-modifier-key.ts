import { useHydrated } from "@tanstack/react-router"

import { MODIFIER_KEYS } from "~/src/data/navigation.constants"

const APPLE_PLATFORM = /Mac|iPhone|iPad/u

export const useModifierKey = (): (typeof MODIFIER_KEYS)[keyof typeof MODIFIER_KEYS] => {
  const hydrated = useHydrated()

  if (hydrated && !APPLE_PLATFORM.test(globalThis.navigator.userAgent)) {
    return MODIFIER_KEYS.OTHER
  }

  return MODIFIER_KEYS.APPLE
}
