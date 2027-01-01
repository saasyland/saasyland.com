import { createColumnHelper } from "@tanstack/react-table"
import { screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vite-plus/test"

import { TABLE } from "~/src/integrations/tanstack-table/table.constants"
import type { Table } from "~/src/integrations/tanstack-table/table.types"
import { nameMatching } from "~/src/integrations/use-intl/__test__/fixtures/messages"

import { TIME_SERIES } from "~/src/modules/_core/constants/time-series"
import type { Testing } from "~/src/modules/_core/types/testing"

import { controlTimers, passTime } from "~/src/lib/testing/lib/clock"
import { fill } from "~/src/lib/testing/lib/fill"
import { presetLabel } from "~/src/lib/testing/lib/time-range-labels"

import {
  SEARCH,
  TEAMS,
  closePopover,
  columnTexts,
  gridMessages,
  renderGrid,
} from "~/src/presentation/components/custom/data-grid/__test__/fixtures/data-grid"

const { filters } = gridMessages

const NOW = new Date("2026-11-22T12:00:00.000Z")

const helper = createColumnHelper<Table["features"], Testing["gridRow"]>()

const TEAM_CHOICES = helper.columns([
  helper.accessor("name", { header: "Name" }),
  helper.accessor("team", { header: "Team", meta: { filter: { kind: TABLE.FILTER.MULTI_SELECT, options: TEAMS } } }),
])

const openFilter = async ({
  column,
  user,
}: {
  readonly column: string
  readonly user: ReturnType<typeof userEvent.setup>
}): Promise<HTMLElement> => {
  await user.click(screen.getByRole("button", { name: new RegExp(`^${filters.filter}`, "u") }))
  await user.click(screen.getByRole("option", { name: new RegExp(`^${column}`, "u") }))

  return screen.getByRole("dialog")
}

const chip = (column: string): HTMLElement => screen.getByRole("group", { hidden: true, name: column })

describe("data grid filters", () => {
  it("lists every column with a filter, the hidden ones too", async () => {
    const user = userEvent.setup()
    renderGrid()

    await user.click(screen.getByRole("button", { name: filters.filter }))

    expect(within(screen.getByRole("dialog")).getByRole("heading", { name: filters.choose })).toBeVisible()
    expect(screen.getAllByRole("option").map((option) => option.textContent)).toStrictEqual(["Name", "Team", "Role", "Age", "Joined"])
  })

  it("filters a text column after the visitor stops typing and counts the filter on the button", async () => {
    const user = controlTimers()
    renderGrid()

    const dialog = await openFilter({ column: "Name", user })

    expect(within(dialog).getByRole("heading", { name: "Filter by Name" })).toBeVisible()
    expect(within(dialog).getByRole("button", { name: filters.clear })).toBeDisabled()

    await user.paste(" ad ")

    await passTime(TABLE.TYPING_DELAY_MS)

    expect(columnTexts("Name")).toStrictEqual(["Ada"])
    expect(screen.getByRole("button", { hidden: true, name: /^Filter1/u })).toBeInTheDocument()

    await user.click(within(dialog).getByRole("button", { name: filters.back }))

    expect(screen.getByRole("option", { name: "Name: contains “ad”" })).toBeVisible()
  })

  it("reopens a filter from its chip", async () => {
    const user = controlTimers()
    renderGrid()

    await openFilter({ column: "Name", user })
    await user.paste("ad")
    await passTime(TABLE.TYPING_DELAY_MS)

    expect(columnTexts("Name")).toStrictEqual(["Ada"])

    await closePopover(user)

    await user.click(within(chip("Name")).getByRole("button", { name: "Name: contains “ad”" }))
    const field = within(screen.getByRole("dialog")).getByRole("textbox", { name: "Name" })

    expect(field).toHaveValue("ad")

    await user.clear(field)
    await passTime(TABLE.TYPING_DELAY_MS)

    expect(columnTexts("Name")).toHaveLength(3)
  })

  it("keeps both a search and the filter chosen before the search was sent", async () => {
    const user = controlTimers()
    const { router } = renderGrid({ props: { id: "people", ...SEARCH } })

    await fill({ field: screen.getByRole("searchbox"), text: "a", user })
    const dialog = await openFilter({ column: "Team", user })
    await user.click(within(dialog).getByRole("option", { name: "Compilers" }))
    await passTime(TABLE.TYPING_DELAY_MS)

    expect(router.state.location.search).toHaveProperty("tables", {
      people: { columnFilters: [{ id: "team", value: "compilers" }], globalFilter: "a" },
    })
    expect(screen.getByRole("searchbox", { hidden: true })).toHaveValue("a")
  })

  it("keeps one option of a single choice and lets the visitor take it back", async () => {
    const user = userEvent.setup()
    renderGrid()

    const dialog = await openFilter({ column: "Team", user })
    await user.click(within(dialog).getByRole("option", { name: "Kernels" }))

    expect(columnTexts("Name")).toStrictEqual(["Alan"])
    expect(within(chip("Team")).getByRole("button", { hidden: true, name: "Team: Kernels" })).toBeInTheDocument()

    await user.click(within(dialog).getByRole("option", { name: "Kernels" }))

    expect(columnTexts("Name")).toHaveLength(3)
    expect(screen.queryByRole("group", { hidden: true, name: "Team" })).not.toBeInTheDocument()
  })

  it("highlights the option under the pointer and shows each choice as a chip in the toolbar while the list stays open", async () => {
    const user = userEvent.setup()
    renderGrid({ props: { columns: TEAM_CHOICES } })

    const dialog = await openFilter({ column: "Team", user })
    const kernels = within(dialog).getByRole("option", { name: "Kernels" })
    await user.hover(kernels)

    expect(kernels).toHaveAttribute("data-hovered", "true")
    expect(kernels).toHaveClass("data-hovered:bg-accent")

    await user.click(within(dialog).getByRole("option", { name: "Compilers" }))

    expect(within(chip("Team")).getByRole("button", { hidden: true, name: "Team: Compilers" })).toBeInTheDocument()
    expect(columnTexts("Name")).toStrictEqual(["Ada", "Grace"])

    await user.click(kernels)

    expect(within(chip("Team")).getByRole("button", { hidden: true, name: "Team: Compilers or Kernels" })).toBeInTheDocument()
    expect(columnTexts("Name")).toHaveLength(3)
    expect(screen.getByRole("dialog")).toBeVisible()
    expect(chip("Team").closest("[data-slot=data-grid-toolbar]")).not.toBeNull()
  })
})

describe("data grid filters with many options", () => {
  it("searches a long list of options", async () => {
    const user = userEvent.setup()
    renderGrid()

    const dialog = await openFilter({ column: "Role", user })
    await user.paste("zzz")

    expect(within(dialog).getByText(filters.options.none)).toBeVisible()

    await user.clear(within(dialog).getByRole("searchbox", { name: filters.options.search }))
    await user.paste("res")

    expect(
      within(dialog)
        .getAllByRole("option")
        .map((option) => option.textContent),
    ).toStrictEqual(["Researcher"])
  })

  it("keeps any of several options and summarises them", async () => {
    const user = userEvent.setup()
    renderGrid()

    const dialog = await openFilter({ column: "Role", user })
    await user.click(within(dialog).getByRole("option", { name: "Researcher" }))
    await user.click(within(dialog).getByRole("option", { name: "Engineer" }))

    expect(columnTexts("Name")).toStrictEqual(["Ada", "Alan"])
    expect(within(chip("Role")).getByRole("button", { hidden: true, name: "Role: Engineer or Researcher" })).toBeInTheDocument()

    await user.click(within(dialog).getByRole("option", { name: "Lead" }))

    expect(within(chip("Role")).getByRole("button", { hidden: true, name: nameMatching("Role: 3 selected") })).toBeInTheDocument()
  })

  it("drops the filter when the last option is taken back", async () => {
    const user = userEvent.setup()
    renderGrid()

    const dialog = await openFilter({ column: "Role", user })
    await user.click(within(dialog).getByRole("option", { name: "Lead" }))

    expect(columnTexts("Name")).toStrictEqual(["Grace"])
    expect(chip("Role")).toBeInTheDocument()

    await user.click(within(dialog).getByRole("option", { name: "Lead" }))

    expect(columnTexts("Name")).toHaveLength(3)
    expect(screen.queryByRole("group", { hidden: true, name: "Role" })).not.toBeInTheDocument()
  })

  it("keeps every option of a short list at once from the keyboard", async () => {
    const user = userEvent.setup()
    renderGrid({ props: { columns: TEAM_CHOICES } })

    await openFilter({ column: "Team", user })
    await user.keyboard("{Control>}a{/Control}")

    expect(within(chip("Team")).getByRole("button", { hidden: true, name: "Team: Compilers or Kernels" })).toBeInTheDocument()
  })
})

describe("data grid range filters", () => {
  it("filters a number range from a lower bound, then between two bounds", async () => {
    const user = userEvent.setup()
    renderGrid()

    const dialog = await openFilter({ column: "Age", user })
    await user.paste("40")
    await user.tab()

    expect(columnTexts("Name")).toStrictEqual(["Grace", "Alan"])
    expect(within(chip("Age")).getByRole("button", { hidden: true, name: "Age: at least 40" })).toBeInTheDocument()

    await user.click(within(dialog).getByRole("textbox", { name: filters.range.max }))
    await user.paste("44")
    await user.tab()

    expect(columnTexts("Name")).toStrictEqual(["Alan"])
    expect(within(chip("Age")).getByRole("button", { hidden: true, name: nameMatching("Age: 40 – 44") })).toBeInTheDocument()
  })

  it("filters a number range from an upper bound and drops it when both bounds are cleared", async () => {
    const user = userEvent.setup()
    renderGrid()

    const dialog = await openFilter({ column: "Age", user })
    await user.tab()
    await user.paste("44")
    await user.tab()

    expect(within(chip("Age")).getByRole("button", { hidden: true, name: "Age: at most 44" })).toBeInTheDocument()

    await user.clear(within(dialog).getByRole("textbox", { name: filters.range.max }))
    await user.tab()

    expect(screen.queryByRole("group", { hidden: true, name: "Age" })).not.toBeInTheDocument()
  })

  it("filters the days of a date column from a preset, in the visitor's time zone", async () => {
    vi.setSystemTime(NOW)
    const user = userEvent.setup()
    renderGrid()

    const dialog = await openFilter({ column: "Joined", user })
    await user.click(within(dialog).getByRole("button", { name: presetLabel(TIME_SERIES.RANGE.LAST_12_MONTHS) }))

    expect(columnTexts("Name")).toStrictEqual(["Ada", "Grace"])

    await user.click(within(dialog).getByRole("button", { name: presetLabel(TIME_SERIES.RANGE.LAST_30_DAYS) }))

    expect(columnTexts("Name")).toStrictEqual(["Ada", "Grace"])

    await user.click(within(dialog).getByRole("button", { name: presetLabel(TIME_SERIES.RANGE.LAST_7_DAYS) }))

    expect(columnTexts("Name")).toStrictEqual(["Ada"])
    expect(
      within(chip("Joined")).getByRole("button", { hidden: true, name: nameMatching("Joined: Nov 16, 2026 – Nov 22, 2026") }),
    ).toBeInTheDocument()
  })

  it("filters the days picked on the calendar", async () => {
    vi.setSystemTime(NOW)
    const user = userEvent.setup()
    renderGrid()

    const dialog = await openFilter({ column: "Joined", user })
    await user.click(within(dialog).getByRole("button", { name: presetLabel(TIME_SERIES.RANGE.LAST_7_DAYS) }))
    const calendar = within(dialog).getByRole("application", { name: /Joined/u })
    await user.click(within(calendar).getByRole("button", { name: /November 1, 2026/u }))
    await user.click(within(calendar).getByRole("button", { name: /November 2, 2026/u }))

    expect(columnTexts("Name")).toStrictEqual(["Grace"])
    expect(
      within(chip("Joined")).getByRole("button", { hidden: true, name: nameMatching("Joined: Nov 1, 2026 – Nov 2, 2026") }),
    ).toBeInTheDocument()
  })

  it("reads the days in UTC when the page sets no time zone", async () => {
    vi.setSystemTime(NOW)
    const user = userEvent.setup()
    renderGrid({ props: {}, withoutTimeZone: true })

    await user.click(
      within(await openFilter({ column: "Joined", user })).getByRole("button", { name: presetLabel(TIME_SERIES.RANGE.LAST_7_DAYS) }),
    )

    expect(columnTexts("Name")).toStrictEqual(["Ada"])
  })

  it("removes a filter from its chip", async () => {
    const user = userEvent.setup()
    renderGrid()

    await user.click(within(await openFilter({ column: "Team", user })).getByRole("option", { name: "Compilers" }))
    await closePopover(user)
    await user.click(screen.getByRole("button", { name: "Remove the Team filter" }))

    expect(columnTexts("Name")).toHaveLength(3)
  })

  it("clears a filter from its editor", async () => {
    const user = userEvent.setup()
    renderGrid()

    const dialog = await openFilter({ column: "Team", user })
    await user.click(within(dialog).getByRole("option", { name: "Kernels" }))
    await user.click(within(dialog).getByRole("button", { name: filters.clear }))

    expect(columnTexts("Name")).toHaveLength(3)
  })

  it("clears every filter at once", async () => {
    const user = userEvent.setup()
    renderGrid()

    await user.click(within(await openFilter({ column: "Team", user })).getByRole("option", { name: "Kernels" }))
    await closePopover(user)
    await user.click(screen.getByRole("button", { name: filters.clearAll }))

    expect(screen.queryByRole("group", { name: filters.active })).not.toBeInTheDocument()
    expect(columnTexts("Name")).toHaveLength(3)
  })
})
