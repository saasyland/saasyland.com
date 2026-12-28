import { destroyAnnouncer } from "@react-aria/live-announcer"
import { noop } from "@tanstack/react-query"
import { getRequest } from "@tanstack/react-start/server"
import * as matchers from "@testing-library/jest-dom/matchers"
import { subscribe } from "node:diagnostics_channel"
import { IntlError } from "use-intl"
import { afterEach, beforeAll, beforeEach, expect, onTestFinished, vi } from "vite-plus/test"

import { clearCookies } from "~/src/lib/testing/lib/clear-cookies"
import { FakeIntersectionObserver } from "~/src/lib/testing/lib/intersection-observer"
import { stubMatchMedia } from "~/src/lib/testing/lib/match-media"
import { FakeResizeObserver } from "~/src/lib/testing/lib/resize-observer"
import { resetTestBindings } from "~/src/lib/testing/mocks/cloudflare"
import { fetchFromProviders, resetProviderDoubles, takeProviderRefusals } from "~/src/lib/testing/mocks/providers"

const intlErrors: string[] = []

const recordIntlErrors = (logged: unknown): void => {
  intlErrors.push(
    ...[logged]
      .flat()
      .filter((entry) => entry instanceof IntlError)
      .map(String),
  )
}

const expectNoProviderRefusals = (): void => {
  expect(takeProviderRefusals(), "requests a provider would refuse").toStrictEqual([])
}

const expectNoIntlErrors = (): void => {
  expect(intlErrors, "errors use-intl logged").toStrictEqual([])
}

beforeAll(() => {
  // Browsers' DOMException is an Error: https://webidl.spec.whatwg.org/#js-DOMException-specialness
  Object.setPrototypeOf(DOMException.prototype, Error.prototype)
  subscribe("console.error", recordIntlErrors)

  expect.extend(matchers)
})

beforeEach(() => {
  resetTestBindings()
  resetProviderDoubles()
  vi.stubGlobal("fetch", fetchFromProviders)
  vi.stubGlobal("IntersectionObserver", FakeIntersectionObserver)
  vi.stubGlobal("ResizeObserver", FakeResizeObserver)
  vi.stubGlobal("scrollTo", noop)
  stubMatchMedia(() => false)
  vi.mocked(getRequest).mockReturnValue(new Request("http://127.0.0.1:3000/"))
  intlErrors.length = 0
  onTestFinished(expectNoIntlErrors)
})

afterEach(() => {
  vi.useRealTimers()
  destroyAnnouncer()

  if ("document" in globalThis) {
    clearCookies()
  }

  expectNoProviderRefusals()
})

vi.mock(import("@tanstack/react-start"), async (importOriginal) => {
  const actual = await importOriginal()
  const { withTestRpc } = await import("~/src/lib/testing/lib/server-function")

  return {
    ...actual,
    createServerFn: new Proxy(actual.createServerFn, {
      apply: (target, thisArg, args: unknown[]) => withTestRpc(Reflect.apply(target, thisArg, args)),
    }),
    getGlobalStartContext: vi.fn<typeof actual.getGlobalStartContext>(),
  }
})

vi.mock(import("@tanstack/react-start/server"), async (importOriginal) => {
  const actual = await importOriginal()

  return { ...actual, getRequest: vi.fn<() => Request>(() => new Request("http://127.0.0.1:3000/")) }
})
