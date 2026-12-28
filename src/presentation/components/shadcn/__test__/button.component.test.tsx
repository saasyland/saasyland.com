import type { JSX } from "react"
import { hydrateRoot } from "react-dom/client"
import { renderToString } from "react-dom/server"

import { act, screen } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vite-plus/test"

import { Button } from "~/src/presentation/components/shadcn/button"

const SEND = "Send"

const OPEN = "Open"

const UNAVAILABLE = "Unavailable"

const DISABLED_LOOK = "disabled:opacity-50"

const WAITING_LOOK = "cursor-progress"

const Buttons = (): JSX.Element => (
  <form method="post">
    <Button type="submit">{SEND}</Button>
    <Button>{OPEN}</Button>
    <Button isDisabled>{UNAVAILABLE}</Button>
  </form>
)

const prerender = (): HTMLDivElement => {
  const container = document.createElement("div")
  document.body.replaceChildren(container)
  container.innerHTML = renderToString(<Buttons />)

  return container
}

afterEach(() => {
  document.body.replaceChildren()
})

describe(Button, () => {
  it("keeps a form's submit button disabled until the form has hydrated, and leaves other buttons alone", () => {
    prerender()

    expect(screen.getByRole("button", { name: SEND })).toBeDisabled()
    expect(screen.getByRole("button", { name: OPEN })).toBeEnabled()
  })

  it("shows the waiting submit button in full with a progress cursor, and dims only a button that is disabled", () => {
    prerender()

    expect(screen.getByRole("button", { name: SEND })).toHaveClass(WAITING_LOOK)
    expect(screen.getByRole("button", { name: SEND })).not.toHaveClass(DISABLED_LOOK)
    expect(screen.getByRole("button", { name: UNAVAILABLE })).toBeDisabled()
    expect(screen.getByRole("button", { name: UNAVAILABLE })).toHaveClass(DISABLED_LOOK)
    expect(screen.getByRole("button", { name: UNAVAILABLE })).not.toHaveClass(WAITING_LOOK)
  })

  it("enables the submit button once the form has hydrated", () => {
    const container = prerender()

    act(() => {
      hydrateRoot(container, <Buttons />)
    })

    expect(screen.getByRole("button", { name: SEND })).toBeEnabled()
    expect(screen.getByRole("button", { name: SEND })).toHaveClass(DISABLED_LOOK)
    expect(screen.getByRole("button", { name: SEND })).not.toHaveClass(WAITING_LOOK)
  })
})
