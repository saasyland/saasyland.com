import { PLATFORM } from "@saasyland/stack/api"
import { QueryClient, defaultScheduler, notifyManager } from "@tanstack/react-query"
import { act, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { toast } from "sonner"
import { IntlProvider } from "use-intl/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { present } from "~/src/platform/testing/lib/present"
import { renderWithRouter } from "~/src/platform/testing/lib/render"
import { reportElementSize } from "~/src/platform/testing/lib/resize-observer"

import { formattedText, getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { READ_OUTCOME } from "~/src/modules/_core/constants/outcome"
import { licenseRow } from "~/src/modules/license/__test__/fixtures/license-row"
import { LICENSE_MUTATION_KEYS, LICENSE_QUERY_KEYS, LICENSE_TIER } from "~/src/modules/license/license.constants"
import type { deactivateLicenseMutation } from "~/src/modules/license/use-cases/deactivate-license"
import { currentLicenseQuery } from "~/src/modules/license/use-cases/get-current-license"
import type { getCurrentLicenseActivations } from "~/src/modules/license/use-cases/get-current-license-activations"

import { LicenseActivations } from "~/src/presentation/components/custom/app/license-activations"

import errorsMessages from "~/messages/en-US/errors.json"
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

const NARROW_GRID_WIDTH = 320

const GRID_HEIGHT = 480

const machine = ({ id, label }: { readonly id: string; readonly label: string }) => ({
  created_at: "2026-09-08T10:00:00.000Z",
  id,
  label,
  license_key_id: POLAR_LICENSE_KEY_ID,
  meta: {},
  modified_at: null,
})

const renderActivations = () => {
  const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false }, queries: { retry: false } } })
  queryClient.setQueryData(currentLicenseQuery.queryKey, {
    license: licenseRow({ polarLicenseKeyId: POLAR_LICENSE_KEY_ID, tier: LICENSE_TIER.CORE }),
  })
  const view = renderWithRouter({
    queryClient,
    ui: (
      <IntlProvider formats={I18N.FORMATS} locale="en-US" messages={getTestMessages("en-US")} timeZone={I18N.DEFAULT_TIMEZONE}>
        <LicenseActivations polarLicenseKeyId={POLAR_LICENSE_KEY_ID} tier={LICENSE_TIER.CORE} />
      </IntlProvider>
    ),
  })

  return { ...view, user: userEvent.setup({ delay: null }) }
}

const freeSlotOf = (label: string): HTMLElement => {
  const [row, ...others] = screen.getAllByRole("row").filter((item) => within(item).queryByText(label) !== null)

  expect(others).toStrictEqual([])

  return within(present(row)).getByRole("button", { name: formattedText({ message: copy.deactivateLabel, values: { machine: label } }) })
}

const confirmIn = (action: string): HTMLElement => within(screen.getByRole("alertdialog")).getByRole("button", { name: action })

beforeEach(() => {
  activationsMock.mockReset().mockResolvedValue({
    activations: [machine({ id: "activation-1", label: LAPTOP }), machine({ id: "activation-2", label: WORKSTATION })],
    limitActivations: LIMIT,
    outcome: READ_OUTCOME.READY,
  })
  deactivateMock.mockReset().mockResolvedValue({ deactivated: true })
  vi.spyOn(toast, "success").mockReturnValue(0)
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe("the machines on a narrow screen", () => {
  it("stacks each machine's system and activation date under its name instead of in columns of their own", async () => {
    reportElementSize({ height: GRID_HEIGHT, width: NARROW_GRID_WIDTH })
    renderActivations()

    const name = await screen.findByText(LAPTOP)

    expect(screen.queryByRole("columnheader", { name: copy.columns.platform })).toBeNull()
    expect(screen.queryByRole("columnheader", { name: copy.columns.activated })).toBeNull()

    const cell = present(name.closest<HTMLElement>("td"))

    expect(within(cell).getByText(copy.platforms.unknown)).toBeVisible()
    expect(within(cell).getByText(/2026/u)).toBeVisible()
  })

  it("names the system a machine reported", async () => {
    activationsMock.mockResolvedValue({
      activations: [{ ...machine({ id: "activation-1", label: LAPTOP }), meta: { platform: PLATFORM.LINUX } }],
      limitActivations: LIMIT,
      outcome: READ_OUTCOME.READY,
    })
    renderActivations()

    await expect(screen.findByText(copy.platforms.linux)).resolves.toBeVisible()
  })
})

describe("a licence whose key is gone while its machines show", () => {
  it("offers no slot to free", async () => {
    const { queryClient } = renderActivations()
    queryClient.setQueryData(currentLicenseQuery.queryKey, {
      license: licenseRow({ polarLicenseKeyId: null, tier: LICENSE_TIER.CORE }),
    })

    await expect(screen.findByText(LAPTOP)).resolves.toBeVisible()
    expect(screen.queryByRole("button", { name: formattedText({ message: copy.deactivateLabel, values: { machine: LAPTOP } }) })).toBeNull()
  })
})

describe("freeing a machine's slot", () => {
  it("drops the freed machine and lowers the count at once, although Polar's read replica still lists it", async () => {
    const { user } = renderActivations()

    await expect(screen.findByText(`2 of ${String(LIMIT)}`)).resolves.toBeVisible()

    await user.click(freeSlotOf(LAPTOP))

    expect(screen.getByRole("alertdialog")).toHaveTextContent(
      formattedText({ message: copy.confirm.description, values: { machine: LAPTOP } }),
    )

    await user.click(confirmIn(copy.confirm.action))

    await waitFor(() => {
      expect(screen.queryByText(LAPTOP)).toBeNull()
    })

    expect(screen.getByText(`1 of ${String(LIMIT)}`)).toBeVisible()
    expect(screen.getByText(WORKSTATION)).toBeVisible()
    expect(deactivateMock).toHaveBeenCalledExactlyOnceWith({ activationId: "activation-1" }, expect.anything())
    expect(activationsMock).toHaveBeenCalledOnce()
    expect(toast.success).toHaveBeenCalledExactlyOnceWith(copy.success)
  })

  it("keeps both machines freed when the second slot is freed right after the first", async () => {
    const { user } = renderActivations()

    await expect(screen.findByText(LAPTOP)).resolves.toBeVisible()

    await user.click(freeSlotOf(LAPTOP))
    await user.click(confirmIn(copy.confirm.action))
    await waitFor(() => {
      expect(screen.queryByText(LAPTOP)).toBeNull()
    })
    await user.click(freeSlotOf(WORKSTATION))
    await user.click(confirmIn(copy.confirm.action))

    await waitFor(() => {
      expect(screen.queryByText(WORKSTATION)).toBeNull()
    })

    expect(screen.getByText(`0 of ${String(LIMIT)}`)).toBeVisible()
    expect(screen.getByText(copy.none)).toBeVisible()
    expect(screen.queryByText(LAPTOP)).toBeNull()
    expect(activationsMock).toHaveBeenCalledOnce()
  })

  it("keeps the machine when the question is cancelled", async () => {
    const { user } = renderActivations()

    await expect(screen.findByText(LAPTOP)).resolves.toBeVisible()

    await user.click(freeSlotOf(LAPTOP))
    await user.click(confirmIn(copy.confirm.cancel))

    await waitFor(() => {
      expect(screen.queryByRole("alertdialog")).toBeNull()
    })

    expect(screen.getByText(LAPTOP)).toBeVisible()
    expect(deactivateMock).not.toHaveBeenCalled()
  })

  it("supports unlimited activations, marks the slot as being freed and keeps the machine when deactivation fails", async () => {
    const request = Promise.withResolvers<{ deactivated: true }>()
    deactivateMock.mockReturnValueOnce(request.promise)
    vi.spyOn(toast, "error").mockReturnValue(0)
    activationsMock.mockResolvedValue({
      activations: [machine({ id: "activation-2", label: WORKSTATION })],
      limitActivations: null,
      outcome: READ_OUTCOME.READY,
    })
    const { user } = renderActivations()

    await expect(screen.findByText("1 in use")).resolves.toBeVisible()

    await user.click(freeSlotOf(WORKSTATION))
    await user.click(confirmIn(copy.confirm.action))

    expect(freeSlotOf(WORKSTATION)).toBeDisabled()

    await act(async () => {
      request.reject(new Error("Deactivation unavailable"))
      await Promise.allSettled([request.promise])
    })

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(errorsMessages.codes.INTERNAL_ERROR)
    })

    expect(screen.getByText(WORKSTATION)).toBeVisible()
    expect(freeSlotOf(WORKSTATION)).toBeEnabled()
  })
})

describe("a read of the key that is still running when a slot is freed", () => {
  beforeEach(() => {
    notifyManager.setScheduler(queueMicrotask)
  })

  afterEach(() => {
    notifyManager.setScheduler(defaultScheduler)
  })

  it("lands without bringing the freed machine back", async () => {
    const deactivation = Promise.withResolvers<{ deactivated: true }>()
    deactivateMock.mockReturnValueOnce(deactivation.promise)
    const { queryClient, user } = renderActivations()

    await expect(screen.findByText(LAPTOP)).resolves.toBeVisible()

    await user.click(freeSlotOf(LAPTOP))
    await user.click(confirmIn(copy.confirm.action))
    const replicaRead = Promise.withResolvers<Awaited<ReturnType<typeof getCurrentLicenseActivations>>>()
    activationsMock.mockReturnValueOnce(replicaRead.promise)
    const refetch = queryClient.refetchQueries({ queryKey: LICENSE_QUERY_KEYS.ACTIVATIONS })
    await act(async () => {
      deactivation.resolve({ deactivated: true })
      await deactivation.promise
    })
    await waitFor(() => {
      expect(screen.queryByText(LAPTOP)).toBeNull()
    })
    await act(async () => {
      replicaRead.resolve({
        activations: [machine({ id: "activation-1", label: LAPTOP }), machine({ id: "activation-2", label: WORKSTATION })],
        limitActivations: LIMIT,
        outcome: READ_OUTCOME.READY,
      })
      await refetch
    })

    expect(queryClient.getQueriesData({ queryKey: LICENSE_QUERY_KEYS.ACTIVATIONS })).toStrictEqual([
      [
        [...LICENSE_QUERY_KEYS.ACTIVATIONS, POLAR_LICENSE_KEY_ID, LICENSE_TIER.CORE],
        { activations: [machine({ id: "activation-2", label: WORKSTATION })], limitActivations: LIMIT, outcome: READ_OUTCOME.READY },
      ],
    ])
    expect(screen.queryByText(LAPTOP)).toBeNull()
    expect(screen.getByText(`1 of ${String(LIMIT)}`)).toBeVisible()
    expect(activationsMock).toHaveBeenCalledTimes(2)
  })
})

describe("when Polar does not answer", () => {
  it("says the machines could not be read and keeps the tier's machine limit, with nothing to free", async () => {
    activationsMock.mockReset().mockResolvedValue({ activations: [], limitActivations: LIMIT, outcome: READ_OUTCOME.UNAVAILABLE })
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
