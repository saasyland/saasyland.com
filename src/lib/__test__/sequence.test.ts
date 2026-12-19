import { describe, expect, it } from "vite-plus/test"

import { foldInSequence, mapInSequence } from "~/src/lib/sequence"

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

describe(mapInSequence, () => {
  it("runs one item at a time, in order, and keeps every result", async () => {
    const started: string[] = []
    const results = await mapInSequence({
      items: LETTERS,

      run: async (letter) => {
        started.push(letter)
        await Promise.resolve()

        return `${letter}${String(started.length)}`
      },
    })

    expect(results).toStrictEqual(["a1", "b2", "c3"])
  })
})
