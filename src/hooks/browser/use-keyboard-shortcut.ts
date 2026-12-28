import { useEffect, useEffectEvent } from "react"

export const useKeyboardShortcut = ({
  isShortcut,
  onPress,
}: {
  readonly isShortcut: (event: KeyboardEvent) => boolean
  readonly onPress: () => void
}): void => {
  const press = useEffectEvent(onPress)

  useEffect(() => {
    const listening = new AbortController()
    document.addEventListener(
      "keydown",
      (event) => {
        if (isShortcut(event)) {
          event.preventDefault()
          press()
        }
      },
      { signal: listening.signal },
    )

    return () => {
      listening.abort()
    }
  }, [isShortcut])
}
