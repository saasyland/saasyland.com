import { expect } from "vite-plus/test"

const anyString = (): unknown => expect.any(String)

export const loggedError = (message: unknown = anyString()): unknown =>
  expect.objectContaining({ message, name: anyString(), stack: anyString() })
