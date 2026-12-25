import { destroyAnnouncer } from "@react-aria/live-announcer"
import { getRequest } from "@tanstack/react-start/server"
import * as matchers from "@testing-library/jest-dom/matchers"
import { subscribe } from "node:diagnostics_channel"
import { IntlError } from "use-intl"
import { afterEach, beforeEach, expect, onTestFinished, vi } from "vite-plus/test"

import { resetTestBindings } from "~/src/platform/testing/mocks/cloudflare"
import { fetchFromProviders, resetProviderDoubles, takeProviderRefusals } from "~/src/platform/testing/mocks/providers"

expect.extend(matchers)

// Browsers' DOMException is an Error: https://webidl.spec.whatwg.org/#js-DOMException-specialness
Object.setPrototypeOf(DOMException.prototype, Error.prototype)

class SilentResizeObserver {
  public readonly disconnect = vi.fn<() => void>()
  public readonly observe = vi.fn<(target: Element) => void>()
  public readonly unobserve = vi.fn<(target: Element) => void>()
}

const intlErrors: string[] = []

subscribe("console.error", (logged) => {
  intlErrors.push(
    ...[logged]
      .flat()
      .filter((entry) => entry instanceof IntlError)
      .map(String),
  )
})

const expectNoIntlErrors = (): void => {
  expect(intlErrors, "errors use-intl logged").toStrictEqual([])
}

beforeEach(() => {
  resetTestBindings()
  resetProviderDoubles()
  vi.stubGlobal("fetch", fetchFromProviders)
  vi.stubGlobal("ResizeObserver", SilentResizeObserver)
  vi.mocked(getRequest).mockReturnValue(new Request("http://127.0.0.1:3000/"))
  intlErrors.length = 0
  onTestFinished(expectNoIntlErrors)
})

afterEach(() => {
  destroyAnnouncer()

  expect(takeProviderRefusals(), "requests a provider would refuse").toStrictEqual([])
})

vi.mock(import("@tanstack/react-start"), async (importOriginal) => {
  const actual = await importOriginal()
  const { withTestRpc } = await import("~/src/platform/testing/lib/server-function")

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
