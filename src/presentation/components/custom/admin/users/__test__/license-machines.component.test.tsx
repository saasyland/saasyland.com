import { PLATFORM } from "@saasyland/stack/api"
import { screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { createTranslator } from "use-intl"
import { describe, expect, it } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { READ_OUTCOME } from "~/src/modules/_core/constants/read-outcome"
import type { License } from "~/src/modules/license/license.types"
import { userActivationsQuery } from "~/src/modules/license/use-cases/get-user-activations"

import { attemptAsync } from "~/src/lib/errors/result"

import { adminQueryClient, renderAdmin } from "~/src/presentation/components/custom/admin/__test__/fixtures"
import { CustomerMachines } from "~/src/presentation/components/custom/admin/users/customer-machines"

import labels from "~/messages/en-US/pages.admin.users.license.json"

const ACCOUNTS = ["ada", "grace", "alan", "edsger"]
const ACTIVATED_AT = new Date("2026-11-12T09:00:00.000Z")

const t = createTranslator({
  formats: I18N.FORMATS,
  locale: I18N.SUPPORTED_LOCALE.EN_US,
  messages: labels,
  timeZone: I18N.DEFAULT_TIMEZONE,
})

const MACHINES: License["userMachines"][] = [
  {
    activations: [{ createdAt: ACTIVATED_AT, id: "activation-linux", label: "Build box", platform: PLATFORM.LINUX }],
    limit: 3,
    outcome: READ_OUTCOME.READY,
    userId: "ada",
  },
  { outcome: READ_OUTCOME.NONE, userId: "grace" },
  { outcome: READ_OUTCOME.UNAVAILABLE, userId: "alan" },
]

const renderCell = (userId: string) => {
  const queryClient = adminQueryClient()
  queryClient.setQueryData(userActivationsQuery({ userIds: ACCOUNTS }).queryKey, { machines: [...MACHINES] })

  return renderAdmin({ queryClient, ui: <CustomerMachines accounts={ACCOUNTS} userId={userId} /> })
}

describe("machines of a customer", () => {
  it("counts a licence's machines and lists them on request", async () => {
    renderCell("ada")

    await userEvent.click(await screen.findByRole("button", { name: t("activations.count", { limit: 3, used: 1 }) }))

    const dialog = await screen.findByRole("dialog", { name: labels.activations.title })

    expect(within(dialog).getByText("Build box")).toBeVisible()
    expect(within(dialog).getByText(labels.activations.platforms.linux)).toBeVisible()
  })

  it.each([
    ["has no key yet", "grace", labels.activations.noKeyShort],
    ["cannot be read from Polar", "alan", labels.activations.polarUnavailable],
    ["has no licence", "edsger", labels.activations.noLicense],
  ])("says so when the customer %s", async (_case, userId, shown) => {
    renderCell(userId)

    await expect(screen.findByText(shown)).resolves.toBeVisible()
  })

  it("draws a placeholder while Polar answers, and says Polar is unavailable when the read fails", async () => {
    const read = Promise.withResolvers<never>()
    const queryClient = adminQueryClient()
    const { queryKey } = userActivationsQuery({ userIds: ACCOUNTS })
    const asked = attemptAsync(() => queryClient.query({ queryFn: () => read.promise, queryKey }))
    const { container } = renderAdmin({ queryClient, ui: <CustomerMachines accounts={ACCOUNTS} userId="ada" /> })

    await waitFor(() => {
      expect(container.querySelector('[data-slot="skeleton"]')).toBeInTheDocument()
    })
    read.reject(new Error("Polar timed out"))
    await asked

    await expect(screen.findByText(labels.activations.polarUnavailable)).resolves.toBeVisible()
  })
})
