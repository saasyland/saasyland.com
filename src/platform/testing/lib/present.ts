import { assert, vi } from "vite-plus/test"

export const present = vi.defineHelper(<Value>(value: Value): NonNullable<Value> => {
  assert.exists(value)

  return value
})
