import type { QueryClient } from "@tanstack/react-query"
import { screen, waitFor, within } from "@testing-library/react"
import { toast } from "sonner"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { currentLicenseKeyQuery } from "~/src/modules/license/use-cases/get-current-license-key"

import { renderAppPalette } from "~/src/presentation/components/custom/app/__test__/app-palette.fixtures"

import paletteMessages from "~/messages/en-US/components.custom.command-palette.json"
import licenseKeyCommandMessages from "~/messages/en-US/components.custom.license-key-command.json"

const KEY = "SAASY-TEST-0000-0001"

const withKey =
  (licenseKey: { isPending: boolean; key?: string }) =>
  (queryClient: QueryClient): void => {
    queryClient.setQueryData(currentLicenseKeyQuery.queryKey, licenseKey)
  }

afterEach(() => {
  vi.restoreAllMocks()
})

describe("copying the licence key from the workspace palette", () => {
  it("copies the issued key, closes the palette and confirms it", async () => {
    const success = vi.spyOn(toast, "success")
    const { open, user } = renderAppPalette(withKey({ isPending: false, key: KEY }))

    const actions = within(await open()).getByRole("group", { name: paletteMessages.groups.actions })
    await user.click(within(actions).getByRole("menuitem", { name: new RegExp(`^${licenseKeyCommandMessages.copyKey}`, "u") }))

    await waitFor(() => {
      expect(success).toHaveBeenCalledWith(licenseKeyCommandMessages.keyCopied)
    })

    await expect(globalThis.navigator.clipboard.readText()).resolves.toBe(KEY)

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull()
    })
  })

  it("says so when the browser refuses to copy", async () => {
    const failure = vi.spyOn(toast, "error")
    const { open, user } = renderAppPalette(withKey({ isPending: false, key: KEY }))
    vi.spyOn(globalThis.navigator.clipboard, "writeText").mockRejectedValue(new Error("Permission denied"))

    await user.click(within(await open()).getByRole("menuitem", { name: new RegExp(`^${licenseKeyCommandMessages.copyKey}`, "u") }))

    await waitFor(() => {
      expect(failure).toHaveBeenCalledWith(licenseKeyCommandMessages.copyFailed)
    })
  })

  it.each([true, false])("offers no copy while the account has no issued key (pending: %s)", async (isPending) => {
    const { open } = renderAppPalette(withKey({ isPending }))

    expect(within(await open()).queryByRole("menuitem", { name: new RegExp(`^${licenseKeyCommandMessages.copyKey}`, "u") })).toBeNull()
  })
})
