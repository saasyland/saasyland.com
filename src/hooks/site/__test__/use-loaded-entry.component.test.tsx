import { type JSX, Suspense } from "react"

import { act, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vite-plus/test"

import { useLoadedEntry } from "~/src/hooks/site/use-loaded-entry"

interface EntryProps {
  readonly cache: Map<string, Promise<string>>
  readonly entry: string | (() => Promise<string>)
}

const Entry = ({ cache, entry }: EntryProps): JSX.Element => <p>{useLoadedEntry({ cache, entry, name: "terms" })}</p>

describe(useLoadedEntry, () => {
  it("returns a value that needs no loading as it is", () => {
    const cache = new Map<string, Promise<string>>()
    render(<Entry cache={cache} entry="ready" />)

    expect(screen.getByText("ready")).toBeInTheDocument()
    expect(cache.size).toBe(0)
  })

  it("suspends until the loader resolves and loads once for every component that reads the same name", async () => {
    const cache = new Map<string, Promise<string>>()
    const load = vi.fn<() => Promise<string>>(() => Promise.resolve("loaded"))

    await act(async () => {
      render(
        <Suspense fallback="waiting">
          <Entry cache={cache} entry={load} />
          <Entry cache={cache} entry={load} />
        </Suspense>,
      )
      await cache.get("terms")
    })

    expect(screen.getAllByText("loaded")).toHaveLength(2)
    expect(load).toHaveBeenCalledOnce()
  })
})
