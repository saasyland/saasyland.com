import { TIME } from "~/src/modules/_core/constants/time"

export const wait = (milliseconds: number): Promise<void> => {
  const { promise, resolve } = Promise.withResolvers<void>()
  setTimeout(resolve, milliseconds)

  return promise
}

const CLOCK_PAD = 2

const pad = (value: number): string => String(value).padStart(CLOCK_PAD, "0")

export const formatClock = (milliseconds: number): string => {
  const totalSeconds = Math.round(milliseconds / TIME.MILLISECONDS_PER_SECOND)
  const hours = Math.floor(totalSeconds / TIME.SECONDS_PER_HOUR)
  const minutes = Math.floor(totalSeconds / TIME.SECONDS_PER_MINUTE) % TIME.MINUTES_PER_HOUR
  const seconds = totalSeconds % TIME.SECONDS_PER_MINUTE

  if (hours > 0) {
    return `${hours}:${pad(minutes)}:${pad(seconds)}`
  }

  return `${minutes}:${pad(seconds)}`
}

const CLOCK = /^(?:(?<hours>\d+):(?=[0-5]\d:))?(?<minutes>\d+):(?<seconds>[0-5]\d)$/u

export const parseClock = (clock: string): number | undefined => {
  const parts = CLOCK.exec(clock.trim())?.groups

  return (
    parts &&
    Number(parts["hours"] ?? 0) * TIME.SECONDS_PER_HOUR + Number(parts["minutes"]) * TIME.SECONDS_PER_MINUTE + Number(parts["seconds"])
  )
}

export const wholeMinutes = (milliseconds: number): number => Math.ceil(milliseconds / TIME.MILLISECONDS_PER_MINUTE)
