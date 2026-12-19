import { useEffect, useEffectEvent } from "react"

interface KeyboardShortcut {
  readonly isShortcut: (event: KeyboardEvent) => boolean
  readonly onPress: () => void
}

export const useKeyboardShortcut = ({ isShortcut, onPress }: KeyboardShortcut): void => {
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
