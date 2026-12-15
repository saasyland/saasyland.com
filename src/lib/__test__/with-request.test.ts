import { isNotFound, isRedirect, notFound, redirect } from "@tanstack/react-router"
import { createServerFn } from "@tanstack/react-start"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { withRequest } from "~/src/lib/with-request"

import { ROUTES } from "~/src/routes"

const THROWN = [
  { is: isRedirect, kind: "a redirect", thrown: (): unknown => redirect({ to: ROUTES.HOME }) },
  { is: isNotFound, kind: "a not found", thrown: (): unknown => notFound() },
]

afterEach(() => vi.restoreAllMocks())

describe("withRequest", () => {
  it.each(THROWN)("passes $kind that a handler throws to the caller unchanged and logs nothing", async ({ is, thrown }) => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => {})
    const action = createServerFn()
      .middleware([withRequest])
      .handler(() => {
        throw thrown()
      })

    const outcome: unknown = await action().catch((error: unknown) => error)

    expect(is(outcome)).toBe(true)
    expect(logged).not.toHaveBeenCalled()
  })
})
