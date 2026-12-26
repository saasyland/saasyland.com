import { describe, expect, it, vi } from "vite-plus/test"

import { loadOnce } from "~/src/lib/docs/load-once"

describe("loadOnce", () => {
  it("returns the same promise for a second call with the same name and loads it once", async () => {
    const cache = new Map<string, Promise<string>>()
    const load = vi.fn<() => Promise<string>>(() => Promise.resolve("glossary"))

    const first = loadOnce({ cache, load, name: "glossary" })
    const second = loadOnce({ cache, load, name: "glossary" })

    expect(second).toBe(first)
    expect(load).toHaveBeenCalledOnce()
    await expect(second).resolves.toBe("glossary")
  })

  it("loads each name separately", async () => {
    const cache = new Map<string, Promise<string>>()
    const load = vi.fn<(name: string) => Promise<string>>((name) => Promise.resolve(name))

    const glossary = loadOnce({ cache, load: () => load("glossary"), name: "glossary" })
    const flows = loadOnce({ cache, load: () => load("flows"), name: "flows" })

    expect(flows).not.toBe(glossary)
    expect(load).toHaveBeenCalledTimes(2)
    await expect(Promise.all([glossary, flows])).resolves.toStrictEqual(["glossary", "flows"])
  })
})
