import { describe, expect, it } from "vite-plus/test"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"

import { awaitsConfirmation } from "~/src/modules/session/session.email-confirmation"

const confirmed = createAuthSessionFixture()
const unconfirmed = { ...confirmed, user: { ...confirmed.user, emailVerified: false } }
const dataUpdatedAt = Date.now()

describe("awaitsConfirmation", () => {
  it("waits while the signed-in address is unconfirmed", () => {
    expect(awaitsConfirmation({ awaitsSignIn: false, state: { data: unconfirmed, dataUpdatedAt } })).toBe(true)
    expect(awaitsConfirmation({ awaitsSignIn: false, state: { data: confirmed, dataUpdatedAt } })).toBe(false)
  })

  it("waits for a signed-out visitor only where the page expects a sign-in", () => {
    expect(awaitsConfirmation({ awaitsSignIn: true, state: { data: null, dataUpdatedAt } })).toBe(true)
    expect(awaitsConfirmation({ awaitsSignIn: false, state: { data: null, dataUpdatedAt } })).toBe(false)
  })

  it("does not wait before the session is known", () => {
    expect(awaitsConfirmation({ awaitsSignIn: true, state: { data: undefined, dataUpdatedAt: 0 } })).toBe(false)
  })
})
