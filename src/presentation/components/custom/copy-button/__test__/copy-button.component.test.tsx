import type { ComponentProps } from "react"

import { act, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { MotionProvider } from "~/src/providers/motion-provider"

import { CopyButton } from "~/src/presentation/components/custom/copy-button/copy-button"

const CONFIRMATION_MS = 2000

const writeText = vi.fn<(value: string) => Promise<void>>()

afterEach(() => {
  writeText.mockReset()
})

const renderButton = (props: Pick<ComponentProps<typeof CopyButton>, "onCopy"> = {}) => {
  vi.stubGlobal("navigator", { clipboard: { writeText } })

  return render(
    <MotionProvider>
      <CopyButton copiedLabel="Copied" copyLabel="Copy command" value="bunx saasyland init" {...props} />
    </MotionProvider>,
  )
}

describe("copy command", () => {
  it("copies the exact command and resets the confirmation after two seconds", async () => {
    writeText.mockResolvedValue(undefined)
    vi.useFakeTimers()
    renderButton()
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Copy command" }))
      await Promise.resolve()
    })

    expect(screen.getByRole("button", { name: "Copied" })).toBeInTheDocument()
    expect(writeText).toHaveBeenCalledExactlyOnceWith("bunx saasyland init")

    await act(() => vi.advanceTimersByTimeAsync(CONFIRMATION_MS - 1))

    expect(screen.getByRole("button", { name: "Copied" })).toBeInTheDocument()

    await act(() => vi.advanceTimersByTimeAsync(1))

    expect(screen.getByRole("button", { name: "Copy command" })).toBeInTheDocument()
  })

  it("tells its owner once the value is on the clipboard, and not when the copy fails", async () => {
    const onCopy = vi.fn<() => void>()
    writeText.mockRejectedValueOnce(new Error("Permission denied")).mockResolvedValueOnce(undefined)
    renderButton({ onCopy })

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Copy command" }))
      await Promise.resolve()
    })

    expect(onCopy).not.toHaveBeenCalled()

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Copy command" }))
      await Promise.resolve()
    })

    expect(onCopy).toHaveBeenCalledOnce()
  })

  it("keeps the copy action available after clipboard permission is denied", async () => {
    writeText.mockRejectedValue(new Error("Permission denied"))
    renderButton()
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Copy command" }))
      await Promise.resolve()
    })

    expect(screen.getByRole("button", { name: "Copy command" })).toBeEnabled()
    expect(screen.queryByText("Copied")).not.toBeInTheDocument()
    expect(writeText).toHaveBeenCalledOnce()
  })

  it("cancels the confirmation timer when the button is removed", async () => {
    writeText.mockResolvedValue(undefined)
    vi.useFakeTimers()
    const { unmount } = renderButton()
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Copy command" }))
      await Promise.resolve()
    })

    expect(screen.getByRole("button", { name: "Copied" })).toBeInTheDocument()

    const clearTimeout = vi.spyOn(globalThis, "clearTimeout")
    unmount()

    expect(clearTimeout).toHaveBeenCalledWith(expect.anything())

    clearTimeout.mockRestore()
  })
})
