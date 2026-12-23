import type { PropsWithChildren } from "react"
import { renderToString } from "react-dom/server"

import { RouterContextProvider, createMemoryHistory, createRootRoute, createRouter, useTags } from "@tanstack/react-router"
import { DEV_STYLES_ATTR } from "@tanstack/router-core"
import { renderHook } from "@testing-library/react"
import { expect, it, vi } from "vite-plus/test"

import { headTagsHook, useHeadTags } from "~/src/hooks/use-head-tags"

import { DocumentHead } from "~/src/presentation/components/custom/document-head"

import { ROUTES } from "~/src/routes"

const createHeadRouter = async () => {
  const router = createRouter({
    history: createMemoryHistory({ initialEntries: [ROUTES.HOME] }),
    routeTree: createRootRoute({
      head: () => ({
        links: [{ [DEV_STYLES_ATTR]: true, href: "/@tanstack-start/styles.css?routes=__root__", rel: "stylesheet" }],
        meta: [{ title: "SaaSy Land" }],
      }),
    }),
  })
  await router.load()

  return router
}

it("keeps the server's development stylesheet for the first pass of hydration, then drops it and the link in the page", async () => {
  const router = await createHeadRouter()
  const wrapper = ({ children }: PropsWithChildren) => <RouterContextProvider router={router}>{children}</RouterContextProvider>
  const container = document.createElement("div")
  container.innerHTML = renderToString(wrapper({ children: <DocumentHead /> }))
  document.body.replaceChildren(container)
  const countLinks = () => container.querySelectorAll(`link[${DEV_STYLES_ATTR}]`).length
  const onRecoverableError = vi.fn<() => void>()
  const tagPerPass: boolean[] = []

  expect(countLinks()).toBe(1)

  renderHook(
    () => {
      const tags = useHeadTags()
      tagPerPass.push(tags.some(({ attrs }) => attrs?.[DEV_STYLES_ATTR] === true))
    },
    { container, hydrate: true, onRecoverableError, wrapper },
  )

  expect(tagPerPass).toStrictEqual([true, false])
  expect(countLinks()).toBe(0)
  expect(onRecoverableError).not.toHaveBeenCalled()
})

it("reads TanStack Router's tags unchanged in the production build, where the server renders no development stylesheet", () => {
  expect(headTagsHook({ isDevelopment: false })).toBe(useTags)
  expect(headTagsHook({ isDevelopment: true })).toBe(useHeadTags)
})
