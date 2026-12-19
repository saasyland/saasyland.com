import { describe, expect, it } from "vite-plus/test"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"

import { awaitsConfirmation } from "~/src/lib/email-confirmation"

const confirmed = createAuthSessionFixture()
const unconfirmed = { ...confirmed, user: { ...confirmed.user, emailVerified: false } }

describe("awaitsConfirmation", () => {
  it("waits while the signed-in address is unconfirmed", () => {
    expect(awaitsConfirmation({ awaitsSignIn: false, session: unconfirmed })).toBe(true)
    expect(awaitsConfirmation({ awaitsSignIn: false, session: confirmed })).toBe(false)
  })

  it("waits for a signed-out visitor only where the page expects a sign-in", () => {
    expect(awaitsConfirmation({ awaitsSignIn: true, session: null })).toBe(true)
    expect(awaitsConfirmation({ awaitsSignIn: false, session: null })).toBe(false)
  })

  it("does not wait before the session is known", () => {
    expect(awaitsConfirmation({ awaitsSignIn: true, session: undefined })).toBe(false)
  })
})
