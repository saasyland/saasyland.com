import { queryOptions } from "@tanstack/react-query"
import { act, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { controlTimers, passTime } from "~/src/platform/testing/lib/clock"
import { fill } from "~/src/platform/testing/lib/fill"
import { present } from "~/src/platform/testing/lib/present"

import { DATA_GRID_TYPING_DELAY_MS } from "~/src/integrations/tanstack-table/table.features"
import type { DataGridPage, DataGridRequest } from "~/src/integrations/tanstack-table/table.types"
import { matchableText } from "~/src/integrations/use-intl/__test__/fixtures/messages"

import { MAX_PAGE_SIZE } from "~/src/modules/_core/constants/pagination"

import { downloadFile } from "~/src/lib/download"

import {
  PEOPLE,
  type Person,
  SEARCH,
  bodyRows,
  clearStoredLayouts,
  closePopover,
  columnTexts,
  gridMessages,
  gridQueryClient,
  renderGrid,
} from "~/src/presentation/components/custom/data-grid/__test__/fixtures/data-grid"
import type { DataGridProps } from "~/src/presentation/components/custom/data-grid/data-grid"

vi.mock(import("~/src/lib/download"), { spy: true })

const { filters, pagination, toolbar } = gridMessages

type FetchPage = (request: DataGridRequest) => Promise<DataGridPage<Person>>

const FIRST_REQUEST: DataGridRequest = { filters: {}, pageIndex: 0, pageSize: 10, search: "", sorting: [] }

const renderServerGrid = (fetchPage: FetchPage) =>
  renderGrid({
    props: {
      ...SEARCH,
      data: [],
      query: (request) => queryOptions<DataGridPage<Person>>({ queryFn: () => fetchPage(request), queryKey: ["people", request] }),
    },
  })

const servedPage = ({ rows, total }: { readonly rows: Person[]; readonly total: number }): FetchPage =>
  vi.fn<FetchPage>().mockResolvedValue({ rows, total })

beforeEach(() => {
  vi.mocked(downloadFile).mockReset().mockReturnValue()
})

afterEach(() => {
  clearStoredLayouts()
  vi.restoreAllMocks()
})

describe("data grid on the server", () => {
  it("asks the server for one page and shows its total", async () => {
    const fetchPage = servedPage({ rows: PEOPLE.slice(0, 2), total: 12 })
    renderServerGrid(fetchPage)

    await expect(screen.findByText("Ada")).resolves.toBeVisible()
    expect(fetchPage).toHaveBeenCalledWith(FIRST_REQUEST)
    expect(screen.getByText("1–10 of 12")).toBeVisible()
    expect(screen.getByRole("table", { name: "People" })).toHaveAttribute("aria-rowcount", "13")
  })

  it("asks for the next page and for the first page again when the sorting changes", async () => {
    const user = userEvent.setup()
    const fetchPage = servedPage({ rows: PEOPLE, total: 30 })
    renderServerGrid(fetchPage)
    await screen.findByText("Ada")

    await user.click(screen.getByRole("button", { name: pagination.next }))
    await waitFor(() => {
      expect(fetchPage).toHaveBeenLastCalledWith({ ...FIRST_REQUEST, pageIndex: 1 })
    })

    await user.click(screen.getByRole("button", { name: "Name" }))
    await waitFor(() => {
      expect(fetchPage).toHaveBeenLastCalledWith({ ...FIRST_REQUEST, sorting: [{ desc: false, id: "name" }] })
    })
  })

  it("sends the trimmed search once the visitor stops typing", async () => {
    const user = controlTimers()
    const fetchPage = servedPage({ rows: PEOPLE, total: 3 })
    renderServerGrid(fetchPage)
    await screen.findByText("Ada")

    await fill({ field: screen.getByRole("searchbox", { name: SEARCH.search }), text: "  ada ", user })
    await passTime(DATA_GRID_TYPING_DELAY_MS)

    await waitFor(() => {
      expect(fetchPage).toHaveBeenLastCalledWith({ ...FIRST_REQUEST, search: "ada" })
    })
  })

  it("sends the filters by column and keeps the server's rows as they come", async () => {
    const user = userEvent.setup()
    const fetchPage = servedPage({ rows: PEOPLE, total: 3 })
    renderServerGrid(fetchPage)
    await screen.findByText("Ada")

    await user.click(screen.getByRole("button", { name: filters.filter }))
    await user.click(screen.getByRole("option", { name: "Team" }))
    await user.click(screen.getByRole("option", { name: "Kernels" }))
    await closePopover(user)

    await waitFor(() => {
      expect(fetchPage).toHaveBeenLastCalledWith({ ...FIRST_REQUEST, filters: { team: "kernels" } })
    })

    expect(columnTexts("Name")).toStrictEqual(["Ada", "Grace", "Alan"])
  })

  it("shows skeleton rows until the first page arrives, then keeps the old page dimmed while the next one loads", async () => {
    const user = userEvent.setup()
    const first = Promise.withResolvers<DataGridPage<Person>>()
    const second = Promise.withResolvers<DataGridPage<Person>>()
    const fetchPage = vi.fn<FetchPage>().mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise)
    const { container } = renderServerGrid(fetchPage)

    expect(screen.getByRole("table", { name: "People" })).toHaveAttribute("aria-busy", "true")
    expect(container.querySelectorAll("tbody [data-slot=skeleton]").length).toBeGreaterThan(0)

    await act(async () => {
      first.resolve({ rows: PEOPLE, total: 12 })
      await first.promise
    })

    await user.click(screen.getByRole("button", { name: pagination.next }))

    expect(screen.getByRole("table", { name: "People" })).toHaveAttribute("aria-busy", "true")
    expect(screen.getByRole("button", { name: pagination.previous })).toBeDisabled()
    expect(columnTexts("Name")).toStrictEqual(["Ada", "Grace", "Alan"])

    second.resolve({ rows: PEOPLE.slice(2), total: 12 })
    await waitFor(() => {
      expect(bodyRows()).toHaveLength(1)
    })

    expect(screen.getByRole("table", { name: "People" })).toHaveAttribute("aria-busy", "false")
  })

  it("exports every page the filters match, not only the one on screen", async () => {
    const user = userEvent.setup()
    const everyone: Person[] = Array.from({ length: MAX_PAGE_SIZE + 2 }, (_, index) => ({
      age: 30,
      id: `p${String(index)}`,
      joined: new Date("2026-11-01T00:00:00.000Z"),
      name: "Ada",
      role: "Engineer",
      team: "kernels",
    }))
    const fetchPage = vi.fn<FetchPage>(({ pageIndex, pageSize }) =>
      Promise.resolve({ rows: everyone.slice(pageIndex * pageSize, (pageIndex + 1) * pageSize), total: everyone.length }),
    )
    renderServerGrid(fetchPage)
    await screen.findAllByText("Ada")

    await user.click(screen.getByRole("button", { name: toolbar.export }))

    await waitFor(() => {
      expect(downloadFile).toHaveBeenCalledOnce()
    })

    const [exportedFile] = present(vi.mocked(downloadFile).mock.lastCall)

    expect(fetchPage).toHaveBeenCalledWith({ ...FIRST_REQUEST, pageSize: MAX_PAGE_SIZE })
    expect(fetchPage).toHaveBeenCalledWith({ ...FIRST_REQUEST, pageIndex: 1, pageSize: MAX_PAGE_SIZE })
    expect(exportedFile.content.trim().split("\r\n")).toHaveLength(everyone.length + 1)
  })

  it("stops exporting when the server runs out of rows before its total", async () => {
    const user = userEvent.setup()
    const fetchPage = vi.fn<FetchPage>(({ pageIndex, pageSize }) =>
      Promise.resolve({ rows: PEOPLE.slice(pageIndex * pageSize, (pageIndex + 1) * pageSize), total: 500 }),
    )
    renderServerGrid(fetchPage)
    await screen.findByText("Ada")

    await user.click(screen.getByRole("button", { name: toolbar.export }))

    await waitFor(() => {
      expect(downloadFile).toHaveBeenCalledOnce()
    })

    const [exportedFile] = present(vi.mocked(downloadFile).mock.lastCall)

    expect(within(document.body).queryByRole("alert")).not.toBeInTheDocument()
    expect(exportedFile.content.trim().split("\r\n")).toHaveLength(PEOPLE.length + 1)
  })
})

type Reorder = NonNullable<DataGridProps<Person>["onReorder"]>

const [ada, grace, alan] = PEOPLE

const copies = (people: readonly (Person | undefined)[]): Person[] => people.flatMap((person) => (person ? [{ ...person }] : []))

const renderOrderedGrid = ({ fetchPage, onReorder }: { readonly fetchPage: FetchPage; readonly onReorder: Reorder }) => {
  const queryClient = gridQueryClient()
  renderGrid({
    props: {
      data: [],
      onReorder,
      query: (request) => queryOptions<DataGridPage<Person>>({ queryFn: () => fetchPage(request), queryKey: ["people", request] }),
    },
    queryClient,
  })

  return queryClient
}

const refetch = async (queryClient: ReturnType<typeof gridQueryClient>): Promise<void> => {
  await act(() => queryClient.invalidateQueries({ queryKey: ["people"] }))
}

describe("data grid order on the server", () => {
  it("saves how many places a row moved and keeps showing its new place until the saved order arrives", async () => {
    const user = userEvent.setup()
    const saved = Promise.withResolvers<undefined>()
    const fetchPage = vi.fn<FetchPage>().mockImplementation(() => Promise.resolve({ rows: copies(PEOPLE), total: 13 }))
    const onReorder = vi.fn<Reorder>().mockReturnValue(saved.promise)
    const queryClient = renderOrderedGrid({ fetchPage, onReorder })
    await screen.findByText("Ada")
    await user.click(screen.getByRole("button", { name: pagination.next }))
    await waitFor(() => {
      expect(fetchPage).toHaveBeenLastCalledWith({ ...FIRST_REQUEST, pageIndex: 1 })
    })

    const [topHandle] = screen.getAllByRole("button", { name: gridMessages.rows.handle })
    present(topHandle).focus()
    await user.keyboard("{ArrowDown}")

    expect(onReorder).toHaveBeenCalledWith({ offset: 1, row: ada })

    await refetch(queryClient)

    expect(columnTexts("Name")).toStrictEqual(["Grace", "Ada", "Alan"])

    fetchPage.mockImplementation(() => Promise.resolve({ rows: copies([grace, alan, ada]), total: 13 }))
    await refetch(queryClient)
    await act(async () => {
      saved.resolve(undefined)
      await saved.promise
    })

    await waitFor(() => {
      expect(columnTexts("Name")).toStrictEqual(["Grace", "Alan", "Ada"])
    })
  })

  it("opens the page a row moves onto with the arrow keys and focuses its handle there", async () => {
    const user = userEvent.setup()
    const saved = Promise.withResolvers<undefined>()
    const pages = [[grace, alan, ada], PEOPLE]
    const fetchPage = vi.fn<FetchPage>(({ pageIndex }) => Promise.resolve({ rows: copies(present(pages[pageIndex])), total: 13 }))
    const onReorder = vi.fn<Reorder>().mockReturnValue(saved.promise)
    renderOrderedGrid({ fetchPage, onReorder })
    await screen.findByText("Ada")
    await user.click(screen.getByRole("button", { name: pagination.next }))
    await waitFor(() => {
      expect(fetchPage).toHaveBeenLastCalledWith({ ...FIRST_REQUEST, pageIndex: 1 })
    })

    const [topHandle] = screen.getAllByRole("button", { name: gridMessages.rows.handle })
    present(topHandle).focus()
    await user.keyboard("{ArrowUp}")

    expect(onReorder).toHaveBeenCalledWith({ offset: -1, row: ada })
    expect(screen.getByText(matchableText({ message: pagination.page, values: { current: 1, total: 2 } }))).toBeVisible()

    await waitFor(() => {
      expect(columnTexts("Name")).toStrictEqual(["Grace", "Alan", "Ada"])
    })
    await waitFor(() => {
      const [bottomHandle] = screen.getAllByRole("button", { name: gridMessages.rows.handle }).toReversed()

      expect(bottomHandle).toHaveFocus()
    })
    await act(async () => {
      saved.resolve(undefined)
      await saved.promise
    })
  })
})
