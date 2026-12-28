import { fireEvent, renderHook } from "@testing-library/react"
import { describe, expect, it, vi } from "vite-plus/test"

import { useKeyboardShortcut } from "~/src/hooks/browser/use-keyboard-shortcut"

const SHORTCUT_KEY = "k"

const isShortcut = (event: KeyboardEvent): boolean => event.key === SHORTCUT_KEY

describe(useKeyboardShortcut, () => {
  it("runs the latest handler for its key, keeps the browser's default for other keys and stops listening on unmount", () => {
    const first = vi.fn<() => void>()
    const latest = vi.fn<() => void>()
    const { rerender, unmount } = renderHook(
      ({ onPress }) => {
        useKeyboardShortcut({ isShortcut, onPress })
      },
      {
        initialProps: { onPress: first },
      },
    )

    rerender({ onPress: latest })

    expect(fireEvent.keyDown(document.body, { key: SHORTCUT_KEY })).toBe(false)
    expect(fireEvent.keyDown(document.body, { key: "j" })).toBe(true)

    unmount()
    fireEvent.keyDown(document.body, { key: SHORTCUT_KEY })

    expect(first).not.toHaveBeenCalled()
    expect(latest).toHaveBeenCalledOnce()
  })
})
