import type { Locator } from "@playwright/test"
import assert from "node:assert/strict"

export const boxOf = async (locator: Locator): Promise<NonNullable<Awaited<ReturnType<Locator["boundingBox"]>>>> => {
  const box = await locator.boundingBox()
  assert.ok(box, `${locator.toString()} has no box on the page`)

  return box
}

export const topOf = async (locator: Locator): Promise<number> => {
  const { y } = await boxOf(locator)

  return y
}
