import { screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { toast } from "sonner"
import { afterEach, assert, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { fill } from "~/src/platform/testing/lib/fill"
import { present } from "~/src/platform/testing/lib/present"
import { stubImageEncoding } from "~/src/platform/testing/mocks/canvas"

import { formattedText, matchableText } from "~/src/integrations/use-intl/__test__/fixtures/messages"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import {
  BUSINESS_NAME_MAX_LENGTH,
  BUSINESS_PROFILE_MUTATION_KEYS,
  BUSINESS_PROFILE_QUERY_KEYS,
} from "~/src/modules/business-profile/business-profile.constants"
import { BUSINESS_LOGO_MAX_BYTES, BUSINESS_LOGO_STORED_TYPES, logoEntries } from "~/src/modules/business-profile/business-profile.logo"
import type { BusinessProfile } from "~/src/modules/business-profile/business-profile.types"
import { businessProfileQuery } from "~/src/modules/business-profile/use-cases/get-business-profile"
import type { removeBusinessLogoMutation } from "~/src/modules/business-profile/use-cases/remove-business-logo"
import type { updateBusinessProfileMutation } from "~/src/modules/business-profile/use-cases/update-business-profile"
import type { uploadBusinessLogoMutation } from "~/src/modules/business-profile/use-cases/upload-business-logo"

import { adminBusinessProfile } from "~/src/presentation/components/custom/admin/__test__/auth.fixtures"
import { adminQueryClient, renderAdmin } from "~/src/presentation/components/custom/admin/__test__/fixtures"
import { BusinessLogoCard } from "~/src/presentation/components/custom/admin/business-logo-card"
import { BusinessProfileCard } from "~/src/presentation/components/custom/admin/business-profile-card"

import validations from "~/messages/en-US/business-profile.validations.json"
import errors from "~/messages/en-US/errors.json"
import labels from "~/messages/en-US/pages.admin.settings.json"

const mocks = vi.hoisted(() => ({
  remove: vi.fn<NonNullable<typeof removeBusinessLogoMutation.mutationFn>>(),
  update: vi.fn<NonNullable<typeof updateBusinessProfileMutation.mutationFn>>(),
  upload: vi.fn<NonNullable<typeof uploadBusinessLogoMutation.mutationFn>>(),
}))

vi.mock(import("~/src/modules/business-profile/use-cases/update-business-profile"), () => ({
  updateBusinessProfileMutation: { mutationFn: mocks.update, mutationKey: BUSINESS_PROFILE_MUTATION_KEYS.UPDATE },
}))
vi.mock(import("~/src/modules/business-profile/use-cases/upload-business-logo"), () => ({
  uploadBusinessLogoMutation: { mutationFn: mocks.upload, mutationKey: BUSINESS_PROFILE_MUTATION_KEYS.UPLOAD_LOGO },
}))
vi.mock(import("~/src/modules/business-profile/use-cases/remove-business-logo"), () => ({
  removeBusinessLogoMutation: { mutationFn: mocks.remove, mutationKey: BUSINESS_PROFILE_MUTATION_KEYS.REMOVE_LOGO },
}))

const { business, logo: logoMessages } = labels
const LOGO = "logos/0195a2b4-6c8d-7e9f-8a0b-00000000b0b0.webp"
const PHOTO = new File([new Uint8Array(2500)], "logo.png", { type: "image/png" })
const SAVED = { address: "2 Market Square\nKraków", name: "Example Studio", supportEmail: "help@example.test" }

const renderCard = ({
  card,
  profile = adminBusinessProfile(),
}: {
  readonly card: "logo" | "profile"
  readonly profile?: BusinessProfile["detail"]
}) => {
  const queryClient = adminQueryClient()
  queryClient.setQueryData(businessProfileQuery.queryKey, profile)
  const invalidateQueries = vi.spyOn(queryClient, "invalidateQueries").mockResolvedValue()
  const ui = card === "logo" ? <BusinessLogoCard /> : <BusinessProfileCard />

  return {
    ...renderAdmin({ path: "/admin/settings", queryClient, ui }),
    invalidateQueries,
    user: userEvent.setup({ delay: null }),
  }
}

const fileInput = (): HTMLInputElement => {
  const input = present(document.querySelector<HTMLInputElement>("input[type=file]"))

  return input
}

beforeEach(() => {
  vi.spyOn(toast, "success").mockReturnValue(0)
  vi.spyOn(toast, "error").mockReturnValue(0)
  stubImageEncoding()
  mocks.update.mockResolvedValue(SAVED)
  mocks.upload.mockResolvedValue({ logo: LOGO })
  mocks.remove.mockResolvedValue({ id: "business" })
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe("business profile card", () => {
  it("fills the form from the saved profile and saves the edited one", async () => {
    const { container, invalidateQueries, user } = renderCard({ card: "profile" })
    const name = screen.getByRole("textbox", { name: business.name })

    expect(container.querySelectorAll("[data-slot=field][data-orientation=responsive]")).toHaveLength(3)
    expect(name).toHaveValue(adminBusinessProfile().name)
    expect(screen.getByRole("textbox", { name: business.supportEmail })).toHaveValue(adminBusinessProfile().supportEmail)
    expect(screen.getByRole("textbox", { name: business.address })).toHaveValue(adminBusinessProfile().address)

    await user.clear(name)
    await fill({ field: name, text: SAVED.name, user })
    await user.clear(screen.getByRole("textbox", { name: business.supportEmail }))
    await fill({ field: screen.getByRole("textbox", { name: business.supportEmail }), text: SAVED.supportEmail, user })
    await user.clear(screen.getByRole("textbox", { name: business.address }))
    await fill({ field: screen.getByRole("textbox", { name: business.address }), text: SAVED.address, user })
    await user.click(screen.getByRole("button", { name: business.save }))

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith(business.saved)
    })

    const [savedProfile] = present(mocks.update.mock.lastCall)

    expect(mocks.update).toHaveBeenCalledOnce()
    expect(savedProfile).toStrictEqual(SAVED)
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: BUSINESS_PROFILE_QUERY_KEYS.ALL })
  })

  it("explains each field it refuses after the field loses focus, and saves nothing", async () => {
    const { user } = renderCard({ card: "profile" })

    await user.clear(screen.getByRole("textbox", { name: business.name }))
    await user.clear(screen.getByRole("textbox", { name: business.supportEmail }))
    await fill({ field: screen.getByRole("textbox", { name: business.supportEmail }), text: "help", user })
    await user.tab()
    await user.click(screen.getByRole("button", { name: business.save }))

    await expect(screen.findByText(validations.nameRequired)).resolves.toBeVisible()
    expect(screen.getByText(validations.emailInvalid)).toBeVisible()
    expect(screen.getByRole("textbox", { name: business.name })).toHaveAttribute("aria-invalid", "true")
    expect(mocks.update).not.toHaveBeenCalled()
  })

  it("names the length a long name may have", async () => {
    const { user } = renderCard({ card: "profile" })

    await fill({ field: screen.getByRole("textbox", { name: business.name }), text: "x".repeat(BUSINESS_NAME_MAX_LENGTH), user })
    await user.tab()

    const message = matchableText({ message: validations.nameMaxLength, values: { max: BUSINESS_NAME_MAX_LENGTH } })

    await expect(screen.findByText(message)).resolves.toBeVisible()
  })

  it("explains a save that failed", async () => {
    mocks.update.mockRejectedValueOnce(new Error(ERROR_CODES.FORBIDDEN))
    const { user } = renderCard({ card: "profile" })

    await user.click(screen.getByRole("button", { name: business.save }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(errors.codes.FORBIDDEN)
    })
  })
})

describe("business logo card", () => {
  it("shows a placeholder for a profile without a logo and offers only an upload", () => {
    const { container } = renderCard({ card: "logo" })

    expect(screen.getByRole("heading", { level: 3, name: logoMessages.title })).toBeVisible()
    expect(container.querySelector("[data-slot=business-logo] img")).toBeNull()
    expect(
      screen.getByText(
        /^The logo of the business, in AVIF, JPEG, PNG, or WEBP up to 10\sMB, scaled to fit within 512 × 512\spixels with its proportions and transparency kept\.$/u,
      ),
    ).toBeVisible()
    expect(screen.getByRole("button", { name: logoMessages.upload })).toBeVisible()
    expect(screen.queryByRole("button", { name: logoMessages.remove })).toBeNull()
  })

  it("scales the chosen image to fit and uploads it, after checking that one is chosen", async () => {
    const { invalidateQueries, user } = renderCard({ card: "logo" })

    await user.click(screen.getByRole("button", { name: logoMessages.upload }))

    await expect(screen.findByText(validations.fileRequired)).resolves.toBeVisible()

    await user.upload(fileInput(), PHOTO)

    expect(screen.getByText("logo.png · 2.5 kB")).toBeVisible()

    await user.click(screen.getByRole("button", { name: logoMessages.upload }))

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith(logoMessages.uploaded)
    })

    expect(createImageBitmap).toHaveBeenCalledWith(PHOTO)
    expect(mocks.upload).toHaveBeenCalledOnce()

    const [form] = present(mocks.upload.mock.lastCall)
    assert(form instanceof FormData, "The upload sent no form")

    const { image } = logoEntries(form)
    assert(image instanceof File)

    expect(image.type).toBe(BUSINESS_LOGO_STORED_TYPES.webp)
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: BUSINESS_PROFILE_QUERY_KEYS.ALL })

    await waitFor(() => {
      expect(screen.queryByText("logo.png · 2.5 kB")).toBeNull()
    })
  })

  it.each([
    { file: new File(["gif"], "logo.gif", { type: "image/gif" }), message: validations.logoTypeUnsupported },
    {
      file: new File([new Uint8Array(BUSINESS_LOGO_MAX_BYTES + 1)], "huge.png", { type: "image/png" }),
      message: matchableText({ message: validations.logoTooLarge, values: { max: 10 } }),
    },
  ])("refuses $file.name before encoding it", async ({ file, message }) => {
    renderCard({ card: "logo" })
    const user = userEvent.setup({ applyAccept: false, delay: null })

    await user.upload(fileInput(), file)
    await user.click(screen.getByRole("button", { name: logoMessages.upload }))

    await expect(screen.findByText(message)).resolves.toBeVisible()
    expect(createImageBitmap).not.toHaveBeenCalled()
  })

  it("keeps the upload pending from the press while the image is read and sent, until the logo is stored", async () => {
    const decoding = Promise.withResolvers()
    const sending = Promise.withResolvers<{ logo: string }>()
    stubImageEncoding({ decoding: decoding.promise })
    mocks.upload.mockReturnValueOnce(sending.promise)
    const { user } = renderCard({ card: "logo" })
    const upload = () => screen.getByRole("button", { name: logoMessages.upload })

    await user.upload(fileInput(), PHOTO)
    await user.click(upload())
    await waitFor(() => {
      expect(upload()).toHaveAttribute("data-pending", "true")
    })

    expect(mocks.upload).not.toHaveBeenCalled()

    decoding.resolve(null)
    await waitFor(() => {
      expect(mocks.upload).toHaveBeenCalledOnce()
    })

    expect(upload()).toHaveAttribute("data-pending", "true")

    sending.resolve({ logo: LOGO })
    await waitFor(() => {
      expect(upload()).not.toHaveAttribute("data-pending")
    })

    expect(toast.success).toHaveBeenCalledWith(logoMessages.uploaded)
  })
})

describe("when the business logo cannot be read or saved, and once it is stored", () => {
  it("says so when the browser cannot read the image, and uploads nothing", async () => {
    stubImageEncoding({ decodes: false })
    const { user } = renderCard({ card: "logo" })

    await user.upload(fileInput(), PHOTO)
    await user.click(screen.getByRole("button", { name: logoMessages.upload }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(logoMessages.unreadable)
    })

    expect(mocks.upload).not.toHaveBeenCalled()
  })

  it("explains an upload that failed and keeps the chosen image", async () => {
    mocks.upload.mockRejectedValueOnce(new Error(ERROR_CODES.TOO_MANY_REQUESTS))
    const { user } = renderCard({ card: "logo" })

    await user.upload(fileInput(), PHOTO)
    await user.click(screen.getByRole("button", { name: logoMessages.upload }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(errors.codes.TOO_MANY_REQUESTS)
    })

    expect(screen.getByText("logo.png · 2.5 kB")).toBeVisible()
  })

  it("shows the stored logo, offers to replace it and removes it", async () => {
    const { invalidateQueries, user } = renderCard({ card: "logo", profile: adminBusinessProfile({ logo: LOGO }) })

    const preview = formattedText({ message: logoMessages.preview, values: { name: adminBusinessProfile().name } })

    expect(screen.getByRole("img", { name: preview })).toHaveAttribute("src", `/media/${LOGO}`)
    expect(screen.getByRole("button", { name: logoMessages.replace })).toBeVisible()

    await user.click(screen.getByRole("button", { name: logoMessages.remove }))

    expect(screen.getByRole("alertdialog")).toHaveTextContent(logoMessages.removeDialog.description)

    await user.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: logoMessages.removeDialog.confirm }))

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith(logoMessages.removed)
    })

    expect(mocks.remove).toHaveBeenCalledOnce()
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: BUSINESS_PROFILE_QUERY_KEYS.ALL })
  })

  it("explains a removal that failed", async () => {
    mocks.remove.mockRejectedValueOnce(new Error(ERROR_CODES.NOT_FOUND))
    const { user } = renderCard({ card: "logo", profile: adminBusinessProfile({ logo: LOGO }) })

    await user.click(screen.getByRole("button", { name: logoMessages.remove }))
    await user.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: logoMessages.removeDialog.cancel }))

    expect(mocks.remove).not.toHaveBeenCalled()

    await user.click(screen.getByRole("button", { name: logoMessages.remove }))
    await user.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: logoMessages.removeDialog.confirm }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(errors.codes.NOT_FOUND)
    })
  })
})
