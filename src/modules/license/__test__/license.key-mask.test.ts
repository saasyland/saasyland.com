import { expect, it } from "vite-plus/test"

import { maskLicenseKey } from "~/src/modules/license/license.key-mask"

it("hides every character but the dashes and the last four", () => {
  expect(maskLicenseKey("ABCD-EFGH-IJKL")).toBe("••••-••••-IJKL")
  expect(maskLicenseKey("ABC")).toBe("ABC")
})
