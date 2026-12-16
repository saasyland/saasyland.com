import { useHydrated } from "@tanstack/react-router"

const MODIFIER_KEYS = {
  APPLE: "⌘",
  OTHER: "Ctrl",
} as const

const APPLE_PLATFORM = /Mac|iPhone|iPad/u

export const useModifierKey = (): (typeof MODIFIER_KEYS)[keyof typeof MODIFIER_KEYS] => {
  const hydrated = useHydrated()

  if (hydrated && !APPLE_PLATFORM.test(globalThis.navigator.userAgent)) {
    return MODIFIER_KEYS.OTHER
  }

  return MODIFIER_KEYS.APPLE
}
