import type { JSX } from "react"
import { renderToString } from "react-dom/server"

import { act, renderHook } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { useMediaQuery } from "~/src/hooks/use-media-query"

const WIDE = "(min-width: 64rem)"
const NARROW = "(max-width: 47.9375rem)"

const viewport = { listeners: new Map<string, Set<() => void>>(), matching: new Set<string>() }

const listenersOf = (query: string): Set<() => void> => {
  const listeners = viewport.listeners.get(query) ?? new Set<() => void>()
  viewport.listeners.set(query, listeners)

  return listeners
}

const setMatch = ({ matches, query }: { readonly matches: boolean; readonly query: string }): void => {
  if (matches) {
    viewport.matching.add(query)
  } else {
    viewport.matching.delete(query)
  }

  for (const listener of listenersOf(query)) {
    listener()
  }
}

const Probe = ({ query }: { readonly query: string }): JSX.Element => <p>{String(useMediaQuery(query))}</p>

beforeEach(() => {
  viewport.listeners.clear()
  viewport.matching.clear()
  vi.stubGlobal(
    "matchMedia",
    vi.fn((media: string) => ({
      addEventListener: (_: string, listener: () => void) => listenersOf(media).add(listener),

      get matches() {
        return viewport.matching.has(media)
      },

      media,
      removeEventListener: (_: string, listener: () => void) => listenersOf(media).delete(listener),
    })),
  )
})

describe("useMediaQuery", () => {
  it("answers in its first render and follows the query's change events", () => {
    setMatch({ matches: true, query: WIDE })
    const rendered: boolean[] = []

    const { result } = renderHook(() => {
      const matches = useMediaQuery(WIDE)
      rendered.push(matches)

      return matches
    })

    expect(rendered).toStrictEqual([true])

    act(() => {
      setMatch({ matches: false, query: WIDE })
    })
    expect(result.current).toBe(false)
  })

  it("renders false on the server, which has no viewport", () => {
    setMatch({ matches: true, query: WIDE })

    expect(renderToString(<Probe query={WIDE} />)).toBe("<p>false</p>")
  })

  it("follows a new query and stops listening to the old one and, once unmounted, to any", () => {
    const { rerender, result, unmount } = renderHook(({ query }) => useMediaQuery(query), { initialProps: { query: WIDE } })
    expect(listenersOf(WIDE).size).toBe(1)

    setMatch({ matches: true, query: NARROW })
    rerender({ query: NARROW })
    expect(result.current).toBe(true)
    expect(listenersOf(WIDE).size).toBe(0)
    expect(listenersOf(NARROW).size).toBe(1)

    unmount()
    expect(listenersOf(NARROW).size).toBe(0)
  })
})
