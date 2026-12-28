import { describe, expect, it } from "vite-plus/test"

import { USER } from "~/src/modules/user/user.constants"
import { getUserInitials, getUserStatus } from "~/src/modules/user/user.utils"

describe("user status helpers", () => {
  it("returns banned when the user is banned", () => {
    expect(getUserStatus({ banned: true, emailVerified: true })).toBe(USER.STATUS.BANNED)
    expect(getUserStatus({ banned: true, emailVerified: false })).toBe(USER.STATUS.BANNED)
  })

  it("returns pending when email is not verified", () => {
    expect(getUserStatus({ banned: false, emailVerified: false })).toBe(USER.STATUS.PENDING)
  })

  it("returns active when verified and not banned", () => {
    expect(getUserStatus({ banned: false, emailVerified: true })).toBe(USER.STATUS.ACTIVE)
  })
})

describe("user initials", () => {
  it.each([
    ["", "?"],
    ["  Grace  ", "GR"],
    ["Ada Lovelace", "AL"],
    ["Ada King Lovelace", "AK"],
  ])("uses meaningful initials for %j", (name, initials) => {
    expect(getUserInitials(name)).toBe(initials)
  })
})
