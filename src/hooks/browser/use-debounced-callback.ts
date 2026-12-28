import { useEffect, useRef } from "react"

export const useDebouncedCallback = <TValue>({
  onSettled,
  delay,
}: {
  readonly onSettled: (value: TValue) => void
  readonly delay: number
}) => {
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  useEffect(
    () => () => {
      clearTimeout(timer.current)
    },
    [],
  )

  return {
    cancel: () => {
      clearTimeout(timer.current)
    },

    schedule: (value: TValue) => {
      clearTimeout(timer.current)
      timer.current = setTimeout(() => {
        onSettled(value)
      }, delay)
    },
  }
}
