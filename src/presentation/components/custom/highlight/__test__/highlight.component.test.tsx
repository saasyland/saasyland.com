import { act, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { assert, describe, expect, it } from "vite-plus/test"

import { MotionProvider } from "~/src/providers/motion-provider"

import { HighlightContent } from "~/src/presentation/components/custom/highlight/highlight-content"
import { HighlightGroup } from "~/src/presentation/components/custom/highlight/highlight-group"
import { HighlightItem } from "~/src/presentation/components/custom/highlight/highlight-item"

const glowOf = (item: Element): Element | null => item.querySelector(":scope > [aria-hidden]")

describe("group highlights", () => {
  it.each([
    { element: "div", item: "DIV" },
    { element: "dl", item: "DIV" },
    { element: "ol", item: "LI" },
    { element: "ul", item: "LI" },
  ] as const)("moves the highlight in a $element group without lifting the item it lights, and clears it", async ({ element, item }) => {
    const { container } = render(
      <MotionProvider>
        <HighlightGroup className="group" element={element} name="specifications">
          <HighlightItem className="first" id="first">
            <HighlightContent className="content">First</HighlightContent>
          </HighlightItem>
          <HighlightItem className="second" id="second">
            Second
          </HighlightItem>
        </HighlightGroup>
      </MotionProvider>,
    )
    const first = screen.getByText("First").closest(".first")

    const second = screen.getByText("Second").closest(".second")
    assert(first, "Highlight items missing")
    assert(second, "Highlight items missing")

    expect(container.querySelector(`${element}.group`)).toHaveClass("isolate")
    expect(screen.getByText("First")).toHaveClass("content", "relative", "z-20")
    expect(first.tagName).toBe(item)
    expect(glowOf(first)).toBeNull()

    fireEvent.mouseEnter(first)

    expect(glowOf(first)).toHaveClass("z-10")

    fireEvent.mouseEnter(second)

    expect(glowOf(second)).toHaveClass("z-10")
    expect([...second.classList].filter((name) => name.startsWith("z-"))).toStrictEqual([])

    fireEvent.mouseLeave(second)
    await waitFor(() => {
      expect(glowOf(second)).toBeNull()
    })
  })

  it("lights the item that holds keyboard focus, keeps it while focus stays in the group and clears it when focus leaves", async () => {
    render(
      <MotionProvider>
        <button type="button">Before</button>
        <HighlightGroup className="group" element="ul" name="focus">
          <HighlightItem className="first" id="first">
            <a href="#first">First</a>
          </HighlightItem>
          <HighlightItem className="second" id="second">
            <a href="#second">Second</a>
          </HighlightItem>
        </HighlightGroup>
      </MotionProvider>,
    )
    const first = screen.getByText("First").closest(".first")

    const second = screen.getByText("Second").closest(".second")
    assert(first, "Highlight items missing")
    assert(second, "Highlight items missing")

    act(() => {
      screen.getByRole("link", { name: "First" }).focus()
    })

    expect(glowOf(first)).toHaveClass("z-10")

    act(() => {
      screen.getByRole("link", { name: "Second" }).focus()
    })

    expect(glowOf(second)).toHaveClass("z-10")

    fireEvent.mouseEnter(first)

    expect(glowOf(first)).toHaveClass("z-10")

    fireEvent.mouseLeave(first)
    await waitFor(() => {
      expect(glowOf(second)).toHaveClass("z-10")
    })
    act(() => {
      screen.getByRole("button", { name: "Before" }).focus()
    })
    await waitFor(() => {
      expect(glowOf(second)).toBeNull()
    })
  })

  it("lights nothing for focus that is not visible", () => {
    render(
      <HighlightGroup className="group" name="pointer">
        <HighlightItem className="item" id="item">
          <a href="#item">Item</a>
        </HighlightItem>
      </HighlightGroup>,
    )
    const item = screen.getByText("Item").closest(".item")
    fireEvent.focus(screen.getByRole("link", { name: "Item" }))

    expect(item?.querySelector(":scope > [aria-hidden]")).toBeNull()
  })
})

describe("group highlights beside items that take none", () => {
  it("clears the highlight over a disabled item and never lights it", async () => {
    render(
      <MotionProvider>
        <HighlightGroup className="group" element="ol" name="lessons">
          <HighlightItem className="open" id="open">
            Open
          </HighlightItem>
          <HighlightItem className="recording" id="recording" isDisabled>
            <button type="button">Recording</button>
          </HighlightItem>
        </HighlightGroup>
      </MotionProvider>,
    )
    const open = screen.getByText("Open").closest(".open")

    const recording = screen.getByText("Recording").closest(".recording")
    assert(open, "Highlight items missing")
    assert(recording, "Highlight items missing")

    fireEvent.mouseEnter(open)

    expect(glowOf(open)).toHaveClass("z-10")

    fireEvent.mouseEnter(recording)
    await waitFor(() => {
      expect(glowOf(open)).toBeNull()
    })
    act(() => {
      screen.getByRole("button", { name: "Recording" }).focus()
    })

    expect(glowOf(recording)).toBeNull()
  })

  it("allows a standalone item without adding hover state", () => {
    render(
      <HighlightItem id="standalone" className="item">
        Standalone
      </HighlightItem>,
    )
    const item = screen.getByText("Standalone")
    fireEvent.mouseEnter(item)

    expect(item.closest(".item")?.querySelector(":scope > [aria-hidden]")).toBeNull()
  })
})
