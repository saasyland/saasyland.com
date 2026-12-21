import { encode } from "uqr"
import { describe, expect, it } from "vite-plus/test"

import { qrCodePath } from "~/src/lib/qr-code"

const VALUE = "otpauth://totp/App?secret=TESTSECRET"

describe("qr code path", () => {
  it("draws one square for each dark module, at its column and row", () => {
    const { data, size } = encode(VALUE, { border: 0 })
    const code = qrCodePath(VALUE)
    const squares = [...code.path.matchAll(/M(?<left>\d+) (?<top>\d+)h1v1h-1z/gu)].map(
      ({ groups }) => `${groups?.["left"]},${groups?.["top"]}`,
    )
    const darkModules = data
      .flatMap((row, top) => row.map((isDark, left) => ({ isDark, square: `${String(left)},${String(top)}` })))
      .filter(({ isDark }) => isDark)
      .map(({ square }) => square)

    expect(code.size).toBe(size)
    expect(squares).toStrictEqual(darkModules)
  })
})
