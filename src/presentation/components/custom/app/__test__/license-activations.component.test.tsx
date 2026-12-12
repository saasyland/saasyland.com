import { screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { toast } from "sonner"
import { IntlProvider } from "use-intl/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { JSON_NULL } from "~/src/platform/testing/lib/json-null"
import { renderWithRouter } from "~/src/platform/testing/lib/render"

import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { LICENSE_MUTATION_KEYS, LICENSE_TIER } from "~/src/modules/license/license.constants"
import type { deactivateLicenseMutation } from "~/src/modules/license/use-cases/deactivate-license"
import type { getCurrentLicenseActivations } from "~/src/modules/license/use-cases/get-current-license-activations"

import { LicenseActivations } from "~/src/presentation/components/custom/app/license-activations"

import pagesLicenseMessages from "~/messages/en-US/pages.license.json"

const activationsMock = vi.hoisted(() => vi.fn<() => ReturnType<typeof getCurrentLicenseActivations>>())
const deactivateMock = vi.hoisted(() => vi.fn<NonNullable<typeof deactivateLicenseMutation.mutationFn>>())

vi.mock(import("~/src/modules/license/use-cases/get-current-license-activations"), async (importOriginal) => {
  const actual = await importOriginal()
  return { ...actual, licenseActivationsQuery: (input) => ({ ...actual.licenseActivationsQuery(input), queryFn: activationsMock }) }
})
vi.mock(import("~/src/modules/license/use-cases/deactivate-license"), () => ({
  deactivateLicenseMutation: { mutationFn: deactivateMock, mutationKey: LICENSE_MUTATION_KEYS.DEACTIVATE },
}))

const { activations: copy } = pagesLicenseMessages
const POLAR_LICENSE_KEY_ID = "polar-license-1"
const LIMIT = 3
const LAPTOP = "Development laptop"
const WORKSTATION = "Workstation"

const machine = (id: string, label: string) => ({
  created_at: "2026-09-08T10:00:00.000Z",
  id,
  label,
  license_key_id: POLAR_LICENSE_KEY_ID,
  meta: {},
  modified_at: JSON_NULL,
})

const renderActivations = () => {
  const view = renderWithRouter(
    <IntlProvider formats={I18N.FORMATS} locale="en-US" messages={getTestMessages("en-US")} timeZone={I18N.DEFAULT_TIMEZONE}>
      <LicenseActivations polarLicenseKeyId={POLAR_LICENSE_KEY_ID} tier={LICENSE_TIER.CORE} />
    </IntlProvider>,
  )
  return { ...view, user: userEvent.setup({ delay: null }) }
}

const freeSlotOf = (label: string): HTMLElement => {
  const [row, ...others] = screen.getAllByRole("listitem").filter((item) => within(item).queryByText(label) !== null)
  expect(others).toStrictEqual([])
  if (row === undefined) {
    throw new Error(`No machine row shows ${label}`)
  }
  return within(row).getByRole("button", { name: copy.deactivate })
}

beforeEach(() => {
  activationsMock
    .mockReset()
    .mockResolvedValue({ activations: [machine("activation-1", LAPTOP), machine("activation-2", WORKSTATION)], limitActivations: LIMIT })
  deactivateMock.mockReset().mockResolvedValue({ deactivated: true })
  vi.spyOn(toast, "success").mockReturnValue(0)
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe("freeing a machine's slot", () => {
  it("drops the freed machine and lowers the count at once, although Polar's read replica still lists it", async () => {
    const { user } = renderActivations()

    expect(await screen.findByText(`2 of ${String(LIMIT)} in use`)).toBeVisible()
    await user.click(freeSlotOf(LAPTOP))

    await waitFor(() => {
      expect(screen.queryByText(LAPTOP)).toBeNull()
    })
    expect(screen.getByText(`1 of ${String(LIMIT)} in use`)).toBeVisible()
    expect(screen.getByText(WORKSTATION)).toBeVisible()
    expect(deactivateMock).toHaveBeenCalledExactlyOnceWith({ activationId: "activation-1" }, expect.anything())
    expect(activationsMock).toHaveBeenCalledOnce()
    expect(toast.success).toHaveBeenCalledExactlyOnceWith(copy.success)
  })

  it("keeps both machines freed when the second slot is freed right after the first", async () => {
    const { user } = renderActivations()

    expect(await screen.findByText(LAPTOP)).toBeVisible()
    await user.click(freeSlotOf(LAPTOP))
    await waitFor(() => {
      expect(screen.queryByText(LAPTOP)).toBeNull()
    })
    await user.click(freeSlotOf(WORKSTATION))

    await waitFor(() => {
      expect(screen.queryByText(WORKSTATION)).toBeNull()
    })
    expect(screen.getByText(`0 of ${String(LIMIT)} in use`)).toBeVisible()
    expect(screen.getByText(copy.none)).toBeVisible()
    expect(screen.queryByText(LAPTOP)).toBeNull()
    expect(activationsMock).toHaveBeenCalledOnce()
  })
})

describe("when Polar does not answer", () => {
  it("says the machines could not be read and keeps the tier's machine limit, with nothing to free", async () => {
    activationsMock.mockReset().mockResolvedValue({ activations: [], limitActivations: LIMIT, unavailable: true })
    renderActivations()

    const status = await screen.findByRole("status")
    expect(status).toHaveTextContent(copy.unavailable.title)
    expect(status).toHaveTextContent(
      `The machines that use your key could not be read from Polar just now. Your key and its limit of ${String(LIMIT)} machines are unchanged`,
    )
    expect(screen.queryByText(copy.none)).toBeNull()
    expect(screen.queryByRole("button", { name: copy.deactivate })).toBeNull()
  })
})
