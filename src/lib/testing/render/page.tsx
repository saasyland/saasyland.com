import { createRoot } from "react-dom/client"

import { destroyAnnouncer } from "@react-aria/live-announcer"
import { noop } from "@tanstack/react-query"
import { RouterProvider } from "@tanstack/react-router"
import { act, configure, render } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeAll } from "vite-plus/test"

import type { Testing } from "~/src/modules/_core/types/testing"

import { createPage } from "~/src/lib/testing/lib/page"

const PAGE_TIMEOUT_MS = 3000

beforeAll(() => {
  // React's document listeners: /docs/testing/writing-tests#whole-pages
  createRoot(document).unmount()
  Element.prototype.scrollTo = noop
  Object.defineProperty(navigator, "connection", { configurable: true, value: { saveData: true } })
  configure({ asyncUtilTimeout: PAGE_TIMEOUT_MS })
})

afterEach(destroyAnnouncer)

export const renderPage = async (options: Testing["page"]) => {
  const router = createPage(options)
  const { queryClient } = router.options.context
  const view = render(<RouterProvider router={router} />, { container: document })
  await act(() => router.load())

  return { ...view, queryClient, router, user: userEvent.setup({ delay: null }) }
}
