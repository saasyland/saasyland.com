import { act } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { vi } from "vite-plus/test"

export const controlTimers = ({ now = new Date() }: { readonly now?: Date } = {}): ReturnType<typeof userEvent.setup> => {
  vi.useFakeTimers({ now, shouldAdvanceTime: true })

  return userEvent.setup({ advanceTimers: vi.advanceTimersByTime, delay: null })
}

export const passTime = async (milliseconds: number): Promise<void> => {
  await act(() => vi.advanceTimersByTimeAsync(milliseconds))
}
