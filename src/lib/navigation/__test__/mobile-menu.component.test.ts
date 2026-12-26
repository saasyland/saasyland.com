import { screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { SITE_MENU_BUTTON_ID, SITE_MENU_ID } from "~/src/modules/_core/constants/element-ids"

import { closeMobileMenu, hideOutsideWhileOpen, mobileMenuPanel, returnFocusToMenuButton } from "~/src/lib/navigation/mobile-menu"

const PAGE = `
  <header><button id="${SITE_MENU_BUTTON_ID}">Open</button></header>
  <main><dialog id="${SITE_MENU_ID}"><a href="/">Home</a></dialog><p>Content</p></main>
  <footer aria-hidden="true"><a href="/blog">Blog</a></footer>
`

const panel = (): HTMLDialogElement => screen.getByRole<HTMLDialogElement>("dialog", { hidden: true })

const link = (name: string): HTMLElement => screen.getByRole("link", { hidden: true, name })

const hiddenElements = (): string[] => [...document.querySelectorAll("[aria-hidden]")].map((element) => element.localName)

const toggle = (newState: "closed" | "open"): void => {
  panel().dispatchEvent(Object.assign(new Event("toggle"), { newState }))
}

beforeEach(() => {
  document.body.innerHTML = PAGE
})

afterEach(() => {
  document.body.replaceChildren()
})

describe("the phone menu", () => {
  it("is found by its id and closed through the Popover API", () => {
    const hidePopover = vi.fn<() => void>()
    Object.assign(panel(), { hidePopover })

    closeMobileMenu()

    expect(mobileMenuPanel()).toBe(panel())
    expect(hidePopover).toHaveBeenCalledOnce()
  })

  it("has nothing to close on a page without it", () => {
    document.body.replaceChildren()

    expect(mobileMenuPanel()).toBeNull()
    expect(closeMobileMenu).not.toThrow()
  })

  it("hides everything around it while it is open and nothing once it closes or goes away", () => {
    const stop = hideOutsideWhileOpen(panel())

    toggle("open")

    expect(hiddenElements()).toStrictEqual(["header", "p", "footer"])

    toggle("closed")

    expect(hiddenElements()).toStrictEqual(["footer"])

    toggle("open")
    stop()

    expect(hiddenElements()).toStrictEqual(["footer"])

    toggle("open")

    expect(hiddenElements()).toStrictEqual(["footer"])
  })

  it("returns focus to its button unless the visitor has moved on", () => {
    const button = screen.getByRole("button", { name: "Open" })

    returnFocusToMenuButton(panel())

    expect(button).toHaveFocus()

    link("Home").focus()
    returnFocusToMenuButton(panel())

    expect(button).toHaveFocus()

    link("Blog").focus()
    returnFocusToMenuButton(panel())

    expect(link("Blog")).toHaveFocus()
  })
})
