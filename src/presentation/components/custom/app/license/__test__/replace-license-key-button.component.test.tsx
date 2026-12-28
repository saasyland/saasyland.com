import { useQuery } from "@tanstack/react-query"
import { screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { toast } from "sonner"
import { IntlProvider } from "use-intl/react"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { AppError } from "~/src/modules/_core/utils/errors"
import { LICENSE } from "~/src/modules/license/license.constants"
import { currentLicenseKeyQuery, type getCurrentLicenseKey } from "~/src/modules/license/use-cases/get-current-license-key"
import type { replaceLicenseKeyMutation } from "~/src/modules/license/use-cases/replace-license-key"

import { renderWithRouter } from "~/src/lib/testing/render/render"

import { ReplaceLicenseKeyButton } from "~/src/presentation/components/custom/app/license/replace-license-key-button"

import errorsMessages from "~/messages/en-US/errors.json"
import pagesLicenseMessages from "~/messages/en-US/pages.license.json"

const keyMock = vi.hoisted(() => vi.fn<() => ReturnType<typeof getCurrentLicenseKey>>())
const replaceMock = vi.hoisted(() => vi.fn<NonNullable<typeof replaceLicenseKeyMutation.mutationFn>>())

vi.mock(import("~/src/modules/license/use-cases/get-current-license-key"), async (importOriginal) => {
  const actual = await importOriginal()

  return { ...actual, currentLicenseKeyQuery: { ...actual.currentLicenseKeyQuery, queryFn: keyMock } }
})
vi.mock(import("~/src/modules/license/use-cases/replace-license-key"), () => ({
  replaceLicenseKeyMutation: { mutationFn: replaceMock, mutationKey: LICENSE.MUTATION_KEYS.REPLACE_KEY },
}))

const { replaceKey: copy } = pagesLicenseMessages
const OLD_KEY = "SAASY-OLD0-0000-0001"
const NEW_KEY = "SAASY-NEW0-0000-0002"

const ShownKey = () => <output>{useQuery(currentLicenseKeyQuery).data?.key}</output>

const renderButton = () => {
  renderWithRouter({
    ui: (
      <IntlProvider
        formats={I18N.FORMATS}
        locale={I18N.SUPPORTED_LOCALE.EN_US}
        messages={getTestMessages(I18N.SUPPORTED_LOCALE.EN_US)}
        timeZone={I18N.DEFAULT_TIMEZONE}
      >
        <ShownKey />
        <ReplaceLicenseKeyButton />
      </IntlProvider>
    ),
  })

  return userEvent.setup({ delay: null })
}

beforeEach(() => {
  keyMock.mockReset().mockResolvedValue({ isPending: false, key: OLD_KEY })
  replaceMock.mockReset().mockResolvedValue({ key: NEW_KEY })
  vi.spyOn(toast, "success").mockReturnValue(0)
  vi.spyOn(toast, "error").mockReturnValue(0)
})

describe(ReplaceLicenseKeyButton, () => {
  it("asks first, then replaces the key and shows the new one in place of the old", async () => {
    const user = renderButton()

    await expect(screen.findByText(OLD_KEY)).resolves.toBeVisible()

    await user.click(screen.getByRole("button", { name: copy.button }))
    const dialog = screen.getByRole("alertdialog", { name: copy.title })

    expect(dialog).toHaveTextContent(copy.description)
    expect(replaceMock).not.toHaveBeenCalled()

    await user.click(screen.getByRole("button", { name: copy.confirm }))

    await expect(screen.findByText(NEW_KEY)).resolves.toBeVisible()
    expect(toast.success).toHaveBeenCalledExactlyOnceWith(copy.success)
  })

  it("keeps the key when the owner cancels", async () => {
    const user = renderButton()
    await screen.findByText(OLD_KEY)

    await user.click(screen.getByRole("button", { name: copy.button }))
    await user.click(screen.getByRole("button", { name: copy.cancel }))

    expect(replaceMock).not.toHaveBeenCalled()
    expect(screen.getByText(OLD_KEY)).toBeVisible()
  })

  it("says why the key could not be replaced and keeps showing the old one", async () => {
    replaceMock.mockRejectedValueOnce(new AppError(ERROR_CODES.CONFLICT))
    const user = renderButton()
    await screen.findByText(OLD_KEY)

    await user.click(screen.getByRole("button", { name: copy.button }))
    await user.click(screen.getByRole("button", { name: copy.confirm }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledExactlyOnceWith(errorsMessages.codes.CONFLICT)
    })

    expect(screen.getByText(OLD_KEY)).toBeVisible()
  })
})
