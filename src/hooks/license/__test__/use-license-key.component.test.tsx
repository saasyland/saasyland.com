import { type JSX, Suspense } from "react"

import { act, screen, waitFor } from "@testing-library/react"
import { IntlProvider } from "use-intl/react"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { LICENSE } from "~/src/modules/license/license.constants"

import { useLicenseKey } from "~/src/hooks/license/use-license-key"

import { controlTimers, passTime } from "~/src/lib/testing/lib/clock"
import { renderWithRouter } from "~/src/lib/testing/render/render"

import { LicenseKeyDelayed } from "~/src/presentation/components/custom/app/license/license-key-delayed"

import pagesLicenseMessages from "~/messages/en-US/pages.license.json"
import { CONTACT_EMAIL } from "~/src/presentation/branding"

const LICENSE_KEY = "issued-license-key"
const PENDING = "Key pending"

const licenseKeyMock = vi.hoisted(() => vi.fn<() => Promise<{ isPending: boolean; key?: string }>>())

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
      <IntlProvider
        locale={I18N.SUPPORTED_LOCALE.EN_US}
        messages={getTestMessages(I18N.SUPPORTED_LOCALE.EN_US)}
        timeZone={I18N.DEFAULT_TIMEZONE}
      >
        <Suspense>
          <KeyProbe />
        </Suspense>
      </IntlProvider>
    ),
  })

beforeEach(() => {
  licenseKeyMock.mockReset().mockResolvedValue({ isPending: true })
})

describe(useLicenseKey, () => {
  it("polls for a key being issued, stops after the wait with the support address, and checks again on request", async () => {
    const user = controlTimers()
    renderProbe()

    await expect(screen.findByText(PENDING)).resolves.toBeVisible()

    await passTime(LICENSE.POLL_MS.KEY)

    expect(licenseKeyMock.mock.calls.length).toBeGreaterThan(1)

    await passTime(LICENSE.KEY.WAIT_MS)

    const retry = await screen.findByRole("button", { name: pagesLicenseMessages.keyDelayed.retry })

    expect(screen.getByRole("link", { name: CONTACT_EMAIL })).toHaveAttribute("href", `mailto:${CONTACT_EMAIL}`)

    const requests = licenseKeyMock.mock.calls.length
    await passTime(LICENSE.POLL_MS.KEY * 3)

    expect(licenseKeyMock).toHaveBeenCalledTimes(requests)

    const issued = Promise.withResolvers<{ isPending: boolean; key: string }>()
    licenseKeyMock.mockReturnValueOnce(issued.promise)
    await user.click(retry)
    await waitFor(() => {
      expect(retry).toBeDisabled()
    })
    await act(async () => {
      issued.resolve({ isPending: false, key: LICENSE_KEY })
      await issued.promise
    })

    await expect(screen.findByText(LICENSE_KEY)).resolves.toBeVisible()
  })

  it("stops waiting without a delay notice once the key has arrived", async () => {
    controlTimers()
    licenseKeyMock.mockResolvedValue({ isPending: false, key: LICENSE_KEY })
    renderProbe()

    await expect(screen.findByText(LICENSE_KEY)).resolves.toBeVisible()

    await passTime(LICENSE.KEY.WAIT_MS)

    expect(screen.queryByRole("button", { name: pagesLicenseMessages.keyDelayed.retry })).toBeNull()
    expect(licenseKeyMock).toHaveBeenCalledOnce()
  })
})
