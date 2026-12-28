import type { JSX } from "react"
import { hydrateRoot } from "react-dom/client"

import { act, renderHook } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { useBodyStamp } from "~/src/hooks/browser/use-body-stamp"

const ATTRIBUTE = "data-test-stamp"
const STAMP = "4242"

const rendered = vi.fn<(stamp: string) => void>()

const Stamp = (): JSX.Element => {
  const stamp = useBodyStamp(ATTRIBUTE)
  rendered(stamp)

  return <output>{stamp}</output>
}

describe(useBodyStamp, () => {
  afterEach(() => {
    document.body.removeAttribute(ATTRIBUTE)
    document.body.replaceChildren()
    rendered.mockClear()
  })

  it("reads the value the Worker stamped on the body, and an empty string when there is none", () => {
    const { result, rerender } = renderHook(() => useBodyStamp(ATTRIBUTE))

    expect(result.current).toBe("")

    document.body.setAttribute(ATTRIBUTE, STAMP)
    rerender()

    expect(result.current).toBe(STAMP)
  })

  it("hydrates the text the Worker wrote beside its stamp in one render", () => {
    const container = document.createElement("div")
    document.body.replaceChildren(container)
    container.innerHTML = `<output>${STAMP}</output>`
    document.body.setAttribute(ATTRIBUTE, STAMP)
    const onRecoverableError = vi.fn<() => void>()

    act(() => {
      hydrateRoot(container, <Stamp />, { onRecoverableError })
    })

    expect(container.textContent).toBe(STAMP)
    expect(rendered.mock.calls).toStrictEqual([[STAMP]])
    expect(onRecoverableError).not.toHaveBeenCalled()
  })
})
