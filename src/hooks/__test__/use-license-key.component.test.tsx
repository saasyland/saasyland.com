import { type JSX, Suspense } from "react"

import { act, screen, waitFor } from "@testing-library/react"
import { IntlProvider } from "use-intl/react"
import { beforeEach, expect, it, vi } from "vite-plus/test"

import { controlTimers, passTime } from "~/src/platform/testing/lib/clock"
import { JSON_NULL } from "~/src/platform/testing/lib/json-null"
import { renderWithRouter } from "~/src/platform/testing/lib/render"

import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"

import { LICENSE_KEY_WAIT_MS, LICENSE_POLL_MS } from "~/src/modules/license/license.constants"

import { useLicenseKey } from "~/src/hooks/use-license-key"

import { LicenseKeyDelayed } from "~/src/presentation/components/custom/app/license-key-delayed"

import pagesLicenseMessages from "~/messages/en-US/pages.license.json"
import { CONTACT_EMAIL } from "~/src/presentation/branding"

const LICENSE_KEY = "issued-license-key"
const PENDING = "Key pending"

const licenseKeyMock = vi.hoisted(() => vi.fn<() => Promise<{ key: string | null | undefined }>>())

vi.mock(import("~/src/modules/license/use-cases/get-current-license-key"), async (importOriginal) => {
  const actual = await importOriginal()

  return { ...actual, licenseKeySetupQuery: { ...actual.licenseKeySetupQuery, queryFn: licenseKeyMock } }
})

const KeyProbe = (): JSX.Element => {
  const { isDelayed, isRefetching, key, retry } = useLicenseKey()

  if (isDelayed) {
    return <LicenseKeyDelayed isRefetching={isRefetching} onRetry={retry} />
  }

  return <p>{key ?? PENDING}</p>
}

const renderProbe = () =>
  renderWithRouter({
    ui: (
      <IntlProvider locale="en-US" messages={getTestMessages("en-US")} timeZone="UTC">
        <Suspense>
          <KeyProbe />
        </Suspense>
      </IntlProvider>
    ),
  })

beforeEach(() => {
  licenseKeyMock.mockReset().mockResolvedValue({ key: JSON_NULL })
})

it("polls for a key being issued, stops after the wait with the support address, and checks again on request", async () => {
  const user = controlTimers()
  renderProbe()

  expect(await screen.findByText(PENDING)).toBeVisible()
  await passTime(LICENSE_POLL_MS.KEY)
  expect(licenseKeyMock.mock.calls.length).toBeGreaterThan(1)
  await passTime(LICENSE_KEY_WAIT_MS)

  const retry = await screen.findByRole("button", { name: pagesLicenseMessages.keyDelayed.retry })
  expect(screen.getByRole("link", { name: CONTACT_EMAIL })).toHaveAttribute("href", `mailto:${CONTACT_EMAIL}`)
  const requests = licenseKeyMock.mock.calls.length
  await passTime(LICENSE_POLL_MS.KEY * 3)
  expect(licenseKeyMock).toHaveBeenCalledTimes(requests)

  const issued = Promise.withResolvers<{ key: string }>()
  licenseKeyMock.mockReturnValueOnce(issued.promise)
  await user.click(retry)
  await waitFor(() => {
    expect(retry).toBeDisabled()
  })
  await act(async () => {
    issued.resolve({ key: LICENSE_KEY })
    await issued.promise
  })
  expect(await screen.findByText(LICENSE_KEY)).toBeVisible()
})

it("stops waiting without a delay notice once the key has arrived", async () => {
  controlTimers()
  licenseKeyMock.mockResolvedValue({ key: LICENSE_KEY })
  renderProbe()

  expect(await screen.findByText(LICENSE_KEY)).toBeVisible()
  await passTime(LICENSE_KEY_WAIT_MS)
  expect(screen.queryByRole("button", { name: pagesLicenseMessages.keyDelayed.retry })).toBeNull()
  expect(licenseKeyMock).toHaveBeenCalledOnce()
})
