import { expect, it } from "vite-plus/test"

import { POLAR_SERVER, polarCheckoutOrigin } from "~/src/integrations/polar/polar.boot"

it("serves each Polar server's checkout from the one origin Polar's embed script accepts messages from", () => {
  expect(polarCheckoutOrigin(POLAR_SERVER.PRODUCTION)).toBe("https://polar.sh")
  expect(polarCheckoutOrigin(POLAR_SERVER.SANDBOX)).toBe("https://sandbox.polar.sh")
})
