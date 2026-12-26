import { describe, expect, it } from "vite-plus/test"

import { foldInSequence } from "~/src/lib/readme/sequence"

const LETTERS = ["a", "b", "c"]

describe(foldInSequence, () => {
  it("passes each item the state the previous one left", async () => {
    await expect(
      foldInSequence({ initial: "", items: LETTERS, step: ({ item, state }) => Promise.resolve(`${state}${item}`) }),
    ).resolves.toBe("abc")
  })

  it("returns the initial state for no items", async () => {
    await expect(
      foldInSequence<string, string>({ initial: "start", items: [], step: ({ state }) => Promise.resolve(`${state}!`) }),
    ).resolves.toBe("start")
  })
})
