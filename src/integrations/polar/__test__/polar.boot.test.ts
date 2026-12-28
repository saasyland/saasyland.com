import { describe, expect, it } from "vite-plus/test"

import { POLAR_SERVER, polarCheckoutOrigin, polarServerOf } from "~/src/integrations/polar/polar.boot"

const UNKNOWN_SERVERS = ["", "staging", "Production", " sandbox"]

describe("the Polar server of a deployment", () => {
  it("serves each Polar server's checkout from the one origin Polar's embed script accepts messages from", () => {
    expect(polarCheckoutOrigin(POLAR_SERVER.PRODUCTION)).toBe("https://polar.sh")
    expect(polarCheckoutOrigin(POLAR_SERVER.SANDBOX)).toBe("https://sandbox.polar.sh")
  })

  it.each(Object.values(POLAR_SERVER))("reads %s from POLAR_SERVER as that Polar server", (server) => {
    expect(polarServerOf(server)).toBe(server)
  })

  it.each(UNKNOWN_SERVERS)("refuses %j in POLAR_SERVER, and a checkout origin for it, and names the values it takes", (value) => {
    const refusal = `POLAR_SERVER names no Polar server: set it to ${POLAR_SERVER.PRODUCTION} or ${POLAR_SERVER.SANDBOX}.`

    expect(() => polarServerOf(value)).toThrow(refusal)
    expect(() => polarCheckoutOrigin(value)).toThrow(refusal)
  })
})
