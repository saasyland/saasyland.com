import { queryOptions } from "@tanstack/react-query"
import { defaultStringifySearch } from "@tanstack/react-router"
import { act, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it } from "vite-plus/test"

import { TABLE } from "~/src/integrations/tanstack-table/table.constants"
import type { Table } from "~/src/integrations/tanstack-table/table.types"

import { PAGINATION } from "~/src/modules/_core/constants/pagination"
import type { Testing } from "~/src/modules/_core/types/testing"

import { controlTimers, passTime } from "~/src/lib/testing/lib/clock"
import { fill } from "~/src/lib/testing/lib/fill"
import { storeLayout, storedLayout } from "~/src/lib/testing/lib/grid-layout"

import {
  PEOPLE,
  SEARCH,
  columnTexts,
  gridMessages,
  renderGrid,
} from "~/src/presentation/components/custom/data-grid/__test__/fixtures/data-grid"

const id = "people"

const { PREVIEW } = PAGINATION.PAGE_SIZE

const [ada] = PEOPLE

const TWO_PAGES = Array.from({ length: PREVIEW + 1 }, (_, index) => ({ ...ada, id: `person-${index}`, name: `Person ${index}` }))

const addressOf = (view: Table["view"]): string => defaultStringifySearch({ tables: { [id]: view } })

const renderAddress = ({ props, view = {} }: { readonly props?: object; readonly view?: Table["view"] } = {}) => ({
  ...renderGrid({ path: `/${addressOf(view)}`, props: { id, ...SEARCH, ...props } }),
  user: userEvent.setup({ delay: null }),
})

const openStandardView = async ({ router }: ReturnType<typeof renderAddress>) => {
  await act(() => router.navigate({ search: {}, to: "." }))
}

const goBack = ({ router }: ReturnType<typeof renderAddress>): void => {
  act(() => {
    router.history.back()
  })
}

describe("the view of a data grid in the address", () => {
  it("opens with the filter, the search and the sorting that the address names", () => {
    renderAddress({
      view: { columnFilters: [{ id: "team", value: "compilers" }], globalFilter: "a", sorting: [{ desc: true, id: "name" }] },
    })

    expect(columnTexts("Name")).toStrictEqual(["Grace", "Ada"])
    expect(screen.getByRole("searchbox")).toHaveValue("a")
  })

  it("names each change in the address, without a new entry in the history", async () => {
    const { router, user } = renderAddress()
    await user.click(screen.getByRole("button", { name: "Name" }))
    await waitFor(() => {
      expect(router.state.location.search).toHaveProperty("tables", { [id]: { sorting: [{ desc: false, id: "name" }] } })
    })
    await fill({ field: screen.getByRole("searchbox"), text: "gr", user })
    await waitFor(() => {
      expect(columnTexts("Name")).toStrictEqual(["Grace"])
    })

    expect(router.state.location.search).toHaveProperty("tables", {
      [id]: { globalFilter: "gr", sorting: [{ desc: false, id: "name" }] },
    })
    expect(router.history).toHaveLength(1)
  })

  it("names the page size beside a later page, and nothing on the first page", async () => {
    storeLayout({ id, layout: { pageSize: PREVIEW } })
    const { router, user } = renderAddress({ props: { data: TWO_PAGES } })
    await user.click(screen.getByRole("button", { name: gridMessages.pagination.next }))
    await waitFor(() => {
      expect(columnTexts("Name")).toStrictEqual([`Person ${PREVIEW}`])
    })

    expect(router.state.location.searchStr).toBe(addressOf({ pagination: { pageIndex: 1, pageSize: PREVIEW } }))

    await user.click(screen.getByRole("button", { name: gridMessages.pagination.previous }))
    await waitFor(() => {
      expect(router.state.location.searchStr).toBe("")
    })
  })

  it("opens the page of a shared address in the size it was shared with", () => {
    renderAddress({ props: { data: TWO_PAGES }, view: { pagination: { pageIndex: 1, pageSize: PREVIEW } } })

    expect(columnTexts("Name")).toStrictEqual([`Person ${PREVIEW}`])
    expect(storedLayout(id)).toBeUndefined()
  })

  it("keeps the size of a shared address on the way back to the first page", async () => {
    const { router, user } = renderAddress({ props: { data: TWO_PAGES }, view: { pagination: { pageIndex: 1, pageSize: PREVIEW } } })
    await user.click(screen.getByRole("button", { name: gridMessages.pagination.previous }))
    await waitFor(() => {
      expect(columnTexts("Name")).toHaveLength(PREVIEW)
    })

    expect(router.state.location.searchStr).toBe(addressOf({ pagination: { pageIndex: 0, pageSize: PREVIEW } }))
  })

  it("shows the standard view for a page size that the grid does not offer", () => {
    renderAddress({ props: { data: TWO_PAGES }, view: { pagination: { pageIndex: 1, pageSize: 3 } } })

    expect(columnTexts("Name")).toHaveLength(TWO_PAGES.length)
  })

  it("moves an address whose page is gone to the last page there is", async () => {
    const { router } = renderAddress({ props: { data: TWO_PAGES }, view: { pagination: { pageIndex: 7, pageSize: PREVIEW } } })
    await waitFor(() => {
      expect(columnTexts("Name")).toStrictEqual([`Person ${PREVIEW}`])
    })

    expect(router.state.location.searchStr).toBe(addressOf({ pagination: { pageIndex: 1, pageSize: PREVIEW } }))
  })

  it("takes the page out of an address whose only page is the first", async () => {
    const { router } = renderAddress({ view: { pagination: { pageIndex: 7, pageSize: PREVIEW } } })
    await waitFor(() => {
      expect(router.state.location.searchStr).toBe("")
    })

    expect(columnTexts("Name")).toStrictEqual(["Ada", "Grace", "Alan"])
  })

  it("shows the standard view for a filter and a sorting it does not know", () => {
    renderAddress({ view: { columnFilters: [{ id: "password", value: "ada" }], sorting: [{ desc: true, id: "password" }] } })

    expect(columnTexts("Name")).toStrictEqual(["Ada", "Grace", "Alan"])
  })
})

describe("the view of a data grid on the way through the history", () => {
  it("shows the search of the entry it returns to, and drops the text that was still being typed", async () => {
    const grid = renderAddress({ view: { globalFilter: "gr" } })
    await openStandardView(grid)
    await waitFor(() => {
      expect(columnTexts("Name")).toStrictEqual(["Ada", "Grace", "Alan"])
    })

    controlTimers()
    await fill({ field: screen.getByRole("searchbox"), text: "alan", user: grid.user })
    goBack(grid)
    await passTime(TABLE.TYPING_DELAY_MS)

    expect(screen.getByRole("searchbox")).toHaveValue("gr")
    expect(columnTexts("Name")).toStrictEqual(["Grace"])
  })

  it("selects nothing in the entry it moves to", async () => {
    const grid = renderAddress({ props: { selectable: true }, view: { globalFilter: "gr" } })
    await grid.user.click(screen.getByRole("checkbox", { name: gridMessages.selection.selectRow }))

    expect(screen.getByRole("region", { name: gridMessages.selection.region })).toBeVisible()

    await openStandardView(grid)
    await waitFor(() => {
      expect(columnTexts("Name")).toStrictEqual(["Ada", "Grace", "Alan"])
    })

    expect(screen.queryByRole("region", { name: gridMessages.selection.region })).not.toBeInTheDocument()
  })

  it("waits for the rows of the entry it returns to before it says that their page is gone", async () => {
    const view = { pagination: { pageIndex: 2, pageSize: PREVIEW } }
    const grid = renderAddress({
      props: {
        data: [],

        query: ({ pageIndex }: Table["request"]) =>
          queryOptions<Table<Testing["gridRow"]>["page"]>({
            queryFn: () => Promise.resolve({ rows: PEOPLE, total: PEOPLE.length + pageIndex * PREVIEW }),
            queryKey: ["people", pageIndex],
          }),
      },
      view,
    })
    await openStandardView(grid)
    await waitFor(() => {
      expect(screen.getByText("1–3 of 3")).toBeVisible()
    })
    grid.queryClient.removeQueries({ queryKey: ["people", 2] })
    goBack(grid)
    await waitFor(() => {
      expect(screen.getByText("11–13 of 13")).toBeVisible()
    })

    expect(grid.router.state.location.searchStr).toBe(addressOf(view))
  })
})
