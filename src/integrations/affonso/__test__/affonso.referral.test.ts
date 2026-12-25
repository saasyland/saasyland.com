import { getRequest } from "@tanstack/react-start/server"
import { describe, expect, it, vi } from "vite-plus/test"

import { TEST_APP_URL } from "~/src/platform/testing/lib/test-request"

import { AFFONSO } from "~/src/integrations/affonso/affonso.constants"
import { affonsoReferralMetadata } from "~/src/integrations/affonso/affonso.referral"

const REFERRAL_ID = "cmh7q6ayf0001jz08referral"
const LONGEST_REFERRAL_ID = "a".repeat(128)

vi.mock(import("@tanstack/react-start/server-only"), () => ({}))

const receiveCookie = (cookie: string): void => {
  vi.mocked(getRequest).mockReturnValue(new Request(TEST_APP_URL, { headers: { cookie } }))
}

const receiveReferral = (value: string): void => {
  receiveCookie(`theme=dark; ${AFFONSO.REFERRAL_COOKIE}=${encodeURIComponent(value)}`)
}

describe("affonso referral metadata", () => {
  it.each([REFERRAL_ID, LONGEST_REFERRAL_ID, "clk_xyz-789"])("passes the referral %s to the checkout metadata", (referral) => {
    receiveReferral(referral)

    expect(affonsoReferralMetadata()).toStrictEqual({ [AFFONSO.METADATA_KEY]: referral })
  })

  it("adds nothing when the visitor carries no referral", () => {
    expect(affonsoReferralMetadata()).toStrictEqual({})

    receiveCookie("theme=dark")

    expect(affonsoReferralMetadata()).toStrictEqual({})
  })

  it.each(["", "a b", "<script>", `${LONGEST_REFERRAL_ID}a`, "ref;id"])("ignores the malformed referral %j", (referral) => {
    receiveReferral(referral)

    expect(affonsoReferralMetadata()).toStrictEqual({})
  })
})
