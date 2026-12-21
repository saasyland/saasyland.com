import { act, createEvent, fireEvent, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, assert, describe, expect, it, vi } from "vite-plus/test"

import {
  clearStoredLayouts,
  closePopover,
  columnTexts,
  gridMessages,
  headerNames,
  renderGrid,
  savedLayout,
  storeLayout,
  storedLayout,
} from "~/src/presentation/components/custom/data-grid/__test__/fixtures/data-grid"

const { column, toolbar } = gridMessages

const COLUMN_DRAG_TYPE = "application/x-data-grid-column"

const TEAM_WIDTH = 176

const header = (name: string): HTMLElement => screen.getByRole("columnheader", { hidden: true, name: new RegExp(`^${name}`, "u") })

const openColumnMenu = async ({
  name,
  user,
}: {
  readonly name: string
  readonly user: ReturnType<typeof userEvent.setup>
}): Promise<HTMLElement> => {
  await user.click(screen.getByRole("button", { name: `${name} column options` }))

  return screen.getByRole("menu")
}

const announced = (): string | null => document.querySelector("[aria-live=polite].sr-only")?.textContent ?? null

const dataTransfer = (): Pick<DataTransfer, "effectAllowed" | "getData" | "setData" | "types"> => {
  const store = new Map<string, string>()

  return {
    effectAllowed: "all",
    getData: (type: string) => store.get(type) ?? "",

    setData: (type: string, value: string) => {
      store.set(type, value)
    },

    types: [COLUMN_DRAG_TYPE],
  }
}

const animationFrames = new Map<number, FrameRequestCallback>()

let lastFrame = 0

const requestFrame = (callback: FrameRequestCallback): number => {
  lastFrame += 1
  animationFrames.set(lastFrame, callback)

  return lastFrame
}

const cancelFrame = (id: number): void => {
  animationFrames.delete(id)
}

const runFrame = (): void => {
  const due = [...animationFrames.values()]
  animationFrames.clear()
  act(() => {
    for (const callback of due) {
      callback(performance.now())
    }
  })
}

afterEach(() => {
  animationFrames.clear()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  clearStoredLayouts()
})

describe("data grid layout", () => {
  it("shows and hides columns from the columns menu and keeps the choice", async () => {
    const user = userEvent.setup()
    renderGrid({ props: { id: "visible" } })

    await user.click(screen.getByRole("button", { name: toolbar.columns }))
    const menu = screen.getByRole("menu", { name: toolbar.columns })

    expect(
      within(menu)
        .getAllByRole("menuitemcheckbox")
        .map((item) => item.textContent),
    ).toStrictEqual(["Name", "Team", "Role", "Age", "Joined", "Profile"])
    expect(within(menu).getByRole("menuitemcheckbox", { name: "Joined" })).toHaveAttribute("aria-checked", "false")

    await user.click(within(menu).getByRole("menuitemcheckbox", { name: "Joined" }))
    await user.click(within(menu).getByRole("menuitemcheckbox", { name: "Team" }))
    await closePopover(user)

    expect(headerNames()).toStrictEqual(["Name", "Role", "Age", "Joined", "Profile"])
    expect(savedLayout("visible")).toStrictEqual({
      columnVisibility: { age: true, joined: true, name: true, profile: true, role: true, team: false },
    })
  })

  it("opens with the layout saved in this browser and resets it to the defaults", async () => {
    const user = userEvent.setup()
    storeLayout({
      id: "saved",
      layout: { columnOrder: ["age", "name"], columnVisibility: { joined: true, team: false }, density: "compact" },
    })
    const { container } = renderGrid({ props: { id: "saved" } })

    expect(headerNames()).toStrictEqual(["Name", "Age", "Role", "Joined", "Profile"])
    expect(container.querySelector("[data-density]")).toHaveAttribute("data-density", "compact")

    await user.click(screen.getByRole("button", { name: toolbar.reset }))

    expect(headerNames()).toStrictEqual(["Name", "Team", "Role", "Age", "Profile"])
    expect(container.querySelector("[data-density]")).toHaveAttribute("data-density", "comfortable")
    expect(screen.getByRole("button", { name: toolbar.reset })).toBeDisabled()
    expect(storedLayout("saved")).toBeUndefined()
    expect(announced()).toBe(toolbar.resetDone)
  })

  it("sorts a column from its menu and says what changed", async () => {
    const user = userEvent.setup()
    renderGrid()

    const menu = await openColumnMenu({ name: "Age", user })

    expect(within(menu).getByRole("menuitem", { name: column.clearSort })).toHaveAttribute("aria-disabled", "true")

    await user.click(within(menu).getByRole("menuitem", { name: column.sortAscending }))

    expect(columnTexts("Age")).toStrictEqual(["36", "41", "45"])
    expect(announced()).toBe("Sorted by Age, ascending.")

    await user.click(within(await openColumnMenu({ name: "Age", user })).getByRole("menuitem", { name: column.sortDescending }))

    expect(columnTexts("Age")).toStrictEqual(["45", "41", "36"])

    await user.click(within(await openColumnMenu({ name: "Age", user })).getByRole("menuitem", { name: column.clearSort }))

    expect(announced()).toBe("No longer sorted by Age.")
  })
})

describe("data grid column menu", () => {
  it("pins a column to the left after the pinned ones and moves it among them", async () => {
    const user = userEvent.setup()
    renderGrid({ props: { selectable: true } })

    expect(within(await openColumnMenu({ name: "Age", user })).getByRole("menuitem", { name: column.unpin })).toHaveAttribute(
      "aria-disabled",
      "true",
    )

    await user.click(screen.getByRole("menuitem", { name: column.pinStart }))

    expect(headerNames()).toStrictEqual(["", "Name", "Age", "Team", "Role", "Profile"])
    expect(header("Age")).toHaveStyle({ "--grid-pin-inset": "220px" })
    expect(announced()).toBe("Age pinned to the left.")

    const menu = await openColumnMenu({ name: "Age", user })

    expect(within(menu).getByRole("menuitem", { name: column.pinStart })).toHaveAttribute("aria-disabled", "true")
    expect(within(menu).queryByRole("menuitem", { name: column.moveEnd })).not.toBeInTheDocument()

    await user.click(within(menu).getByRole("menuitem", { name: column.moveStart }))

    expect(headerNames()).toStrictEqual(["", "Age", "Name", "Team", "Role", "Profile"])
    expect(announced()).toBe("Age moved before Name.")
  })

  it("pins a column to the right and unpins it", async () => {
    const user = userEvent.setup()
    renderGrid()

    await user.click(within(await openColumnMenu({ name: "Age", user })).getByRole("menuitem", { name: column.pinEnd }))

    expect(headerNames()).toStrictEqual(["Name", "Team", "Role", "Profile", "Age"])
    expect(header("Age")).toHaveStyle({ "--grid-pin-inset": "0px" })
    expect(announced()).toBe("Age pinned to the right.")

    await user.click(within(await openColumnMenu({ name: "Age", user })).getByRole("menuitem", { name: column.unpin }))

    expect(headerNames()).toStrictEqual(["Name", "Team", "Role", "Age", "Profile"])
    expect(announced()).toBe("Age unpinned.")
  })

  it("moves and hides a column that is not pinned", async () => {
    const user = userEvent.setup()
    renderGrid()

    await user.click(within(await openColumnMenu({ name: "Team", user })).getByRole("menuitem", { name: column.moveEnd }))

    expect(headerNames()).toStrictEqual(["Name", "Role", "Team", "Age", "Profile"])
    expect(announced()).toBe("Team moved after Role.")

    await user.click(within(await openColumnMenu({ name: "Team", user })).getByRole("menuitem", { name: column.hide }))

    expect(headerNames()).toStrictEqual(["Name", "Role", "Age", "Profile"])
    expect(announced()).toBe("Team hidden. Show it again from the Columns menu.")
  })

  it("offers no sorting in the menu of a column that cannot sort, and no hiding where it is not allowed", async () => {
    const user = userEvent.setup()
    renderGrid()

    const menu = await openColumnMenu({ name: "Profile", user })

    expect(within(menu).queryByRole("menuitem", { name: column.sortAscending })).not.toBeInTheDocument()
    expect(within(menu).queryByRole("menuitem", { name: column.moveStart })).not.toBeInTheDocument()
    expect(within(menu).getByRole("menuitem", { name: column.hide })).toBeVisible()
  })
})

describe("data grid column dragging", () => {
  it("moves a column by dragging its header onto another one in the same region", () => {
    renderGrid()
    const transfer = dataTransfer()

    fireEvent.dragStart(header("Age"), { dataTransfer: transfer })

    expect(header("Age")).toHaveClass("opacity-50")

    const ignored = createEvent.dragOver(header("Name"), { dataTransfer: transfer })
    fireEvent(header("Name"), ignored)

    expect(ignored.defaultPrevented).toBe(false)

    const accepted = createEvent.dragOver(header("Team"), { dataTransfer: transfer })
    fireEvent(header("Team"), accepted)

    expect(accepted.defaultPrevented).toBe(true)
    expect(header("Team")).toHaveClass("bg-muted")

    fireEvent.dragLeave(header("Team"))

    expect(header("Team")).not.toHaveClass("bg-muted")

    fireEvent.dragOver(header("Team"), { dataTransfer: transfer })
    fireEvent.drop(header("Team"), { dataTransfer: transfer })
    fireEvent.dragEnd(header("Age"))

    expect(headerNames()).toStrictEqual(["Name", "Age", "Team", "Role", "Profile"])
    expect(announced()).toBe("Age moved before Team.")
  })

  it("takes a column drag as soon as it enters a header of the same region, so Safari drops it there", () => {
    renderGrid()
    const transfer = dataTransfer()

    fireEvent.dragStart(header("Age"), { dataTransfer: transfer })

    expect(fireEvent.dragEnter(header("Name"), { dataTransfer: transfer })).toBe(true)
    expect(header("Name")).not.toHaveClass("bg-muted")
    expect(fireEvent.dragEnter(header("Team"), { dataTransfer: transfer })).toBe(false)
    expect(header("Team")).toHaveClass("bg-muted")
  })

  it("ignores a drop that no column drag started", () => {
    renderGrid()

    fireEvent.drop(header("Team"), { dataTransfer: dataTransfer() })

    expect(headerNames()).toStrictEqual(["Name", "Team", "Role", "Age", "Profile"])
  })
})

describe("data grid column resizing", () => {
  it("resizes a column with the arrow keys and keeps the width", async () => {
    const user = userEvent.setup()
    renderGrid({ props: { id: "sized" } })
    const resizer = screen.getByRole("slider", { name: "Resize the Team column" })

    expect(resizer).toHaveValue("176")

    resizer.focus()
    await user.keyboard("{ArrowRight}{ArrowRight}{ArrowLeft}{Enter}")

    expect(resizer).toHaveValue("192")
    expect(savedLayout("sized")).toStrictEqual({ columnSizing: { team: 192 } })
  })

  it("follows a dragged edge in every frame and saves the width once, when the drag ends", () => {
    vi.stubGlobal("requestAnimationFrame", requestFrame)
    vi.stubGlobal("cancelAnimationFrame", cancelFrame)
    renderGrid({ props: { id: "dragged" } })
    const resizer = screen.getByRole("slider", { name: "Resize the Team column" })
    const handle = resizer.nextElementSibling
    assert(handle)
    const cookieWrites = vi.spyOn(document, "cookie", "set")

    fireEvent.mouseDown(handle, { clientX: 100 })
    for (const clientX of [110, 120, 130]) {
      fireEvent.mouseMove(document, { clientX: clientX - 5 })
      fireEvent.mouseMove(document, { clientX })
      runFrame()

      expect(resizer).toHaveValue(String(TEAM_WIDTH + clientX - 100))
    }

    expect(cookieWrites).not.toHaveBeenCalled()

    fireEvent.mouseUp(document, { clientX: 140 })

    expect(resizer).toHaveValue(String(TEAM_WIDTH + 40))
    expect(cookieWrites).toHaveBeenCalledOnce()
    expect(savedLayout("dragged")).toStrictEqual({ columnSizing: { team: TEAM_WIDTH + 40 } })
  })

  it("saves the width once when a touch drag on a column's edge is cancelled", () => {
    vi.stubGlobal("requestAnimationFrame", requestFrame)
    vi.stubGlobal("cancelAnimationFrame", cancelFrame)
    renderGrid({ props: { id: "cancelled" } })
    const resizer = screen.getByRole("slider", { name: "Resize the Team column" })
    const handle = resizer.nextElementSibling
    assert(handle)
    const cookieWrites = vi.spyOn(document, "cookie", "set")

    fireEvent.touchStart(handle, { touches: [{ clientX: 100 }] })
    fireEvent.touchMove(document, { touches: [{ clientX: 124 }] })
    runFrame()

    expect(cookieWrites).not.toHaveBeenCalled()

    fireEvent.touchCancel(document, { touches: [] })

    expect(resizer).toHaveValue(String(TEAM_WIDTH + 24))
    expect(cookieWrites).toHaveBeenCalledOnce()
    expect(savedLayout("cancelled")).toStrictEqual({ columnSizing: { team: TEAM_WIDTH + 24 } })
  })

  it("writes nothing when two fingers touch a column's edge, which resizes nothing", () => {
    renderGrid({ props: { id: "pinched" } })
    const resizer = screen.getByRole("slider", { name: "Resize the Team column" })
    const handle = resizer.nextElementSibling
    assert(handle)
    const cookieWrites = vi.spyOn(document, "cookie", "set")

    fireEvent.touchStart(handle, { touches: [{ clientX: 100 }, { clientX: 140 }] })
    fireEvent.touchEnd(document, { touches: [] })

    expect(resizer).toHaveValue(String(TEAM_WIDTH))
    expect(cookieWrites).not.toHaveBeenCalled()
  })

  it("resizes a column by dragging its edge and resets it with a double click", async () => {
    const user = userEvent.setup()
    renderGrid()
    const resizer = screen.getByRole("slider", { name: "Resize the Team column" })
    const handle = resizer.nextElementSibling
    assert(handle)

    fireEvent.mouseDown(handle, { clientX: 100 })
    fireEvent.mouseMove(document, { clientX: 140 })
    fireEvent.mouseUp(document, { clientX: 140 })

    expect(resizer).toHaveValue("216")

    fireEvent.touchStart(handle, { touches: [{ clientX: 100 }] })
    fireEvent.touchEnd(document, { touches: [] })
    await user.dblClick(handle)

    expect(resizer).toHaveValue("176")

    fireEvent.change(resizer, { target: { value: "200" } })

    expect(resizer).toHaveValue("200")
  })
})
