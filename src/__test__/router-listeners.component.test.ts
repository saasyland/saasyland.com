import { createRootRoute } from "@tanstack/react-router"
import { expect, it, vi } from "vite-plus/test"

import {
  createAuthSessionFixture,
  createMissingAuthSessionResult,
} from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"

import { SESSION_ATTRIBUTE } from "~/src/modules/session/session.constants"
import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

import { isStaleBuildError } from "~/src/lib/stale-build"

import { getRouter } from "~/src/router"

const PAGE_EVENTS = ["pointermove", "vite:preloadError"] as const

vi.mock("~/src/routeTree.gen", () => ({ routeTree: createRootRoute() }))

const focusListeners = ({ subscribers }: ReturnType<typeof getRouter>) =>
  [...subscribers].filter(({ eventType }) => eventType === "onResolved")

it("adds each of the page's listeners once in the browser, also when a hot reload creates the router again", () => {
  const addEventListener = vi.spyOn(globalThis, "addEventListener")
  const routers = [getRouter(), getRouter()]
  const listenersOf = (event: string) =>
    new Set(addEventListener.mock.calls.filter(([type]) => type === event).map(([, listener]) => listener))

  expect(routers.map((router) => focusListeners(router).length)).toStrictEqual([1, 1])
  expect(PAGE_EVENTS.map((event) => listenersOf(event).size)).toStrictEqual([1, 1])
})

it("restores one press for a press that Safari reports as a move, however often the router is created", () => {
  getRouter()
  getRouter()
  const pressed = vi.fn<() => void>()
  document.body.addEventListener("pointerdown", pressed)
  document.body.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, buttons: 1, pointerType: "mouse" }))

  expect(pressed).toHaveBeenCalledOnce()
})

it("remembers the files Vite fails to preload from the moment the router exists", () => {
  getRouter()
  const failed = new Error("Unable to preload CSS for http://127.0.0.1:3000/_build/video-player-CQyycmlF.css")
  globalThis.dispatchEvent(Object.assign(new Event("vite:preloadError"), { payload: failed }))

  expect(isStaleBuildError(failed)).toBe(true)
})

it("keeps the page's session mark in step with the session in the query cache", () => {
  const { queryClient } = getRouter().options.context
  queryClient.setQueryData(getCurrentSessionQuery.queryKey, createAuthSessionFixture())

  expect(document.documentElement).toHaveAttribute(SESSION_ATTRIBUTE)

  queryClient.setQueryData(getCurrentSessionQuery.queryKey, createMissingAuthSessionResult())

  expect(document.documentElement).not.toHaveAttribute(SESSION_ATTRIBUTE)
})
