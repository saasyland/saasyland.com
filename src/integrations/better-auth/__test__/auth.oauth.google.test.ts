import { describe, expect, it } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { readGoogleClient } from "~/src/integrations/better-auth/auth.oauth.google"

import { jsonFileText } from "~/src/lib/encoding/json-file"

const CALLBACK_URL = "https://preview.saasyland.com/api/auth/callback/google"

const CLIENT = {
  client_id: "123456789012-abcdefghijklmnopqrstuvwxyz012345.apps.googleusercontent.com",
  client_secret: "google-client-secret",
  project_id: "saasyland",
}

describe(readGoogleClient, () => {
  it("reads the keys of a web client that returns to the callback address", () => {
    const contents = jsonFileText({ web: { ...CLIENT, redirect_uris: ["https://saasyland.com/other", CALLBACK_URL] } })

    expect(readGoogleClient({ callbackUrl: CALLBACK_URL, contents })).toStrictEqual({
      clientId: CLIENT.client_id,
      clientSecret: CLIENT.client_secret,
    })
  })

  it.each([
    ["returns to another address", { ...CLIENT, redirect_uris: ["http://localhost:3000/api/auth/callback/google"] }],
    ["returns to no address", CLIENT],
  ])("refuses a web client that %s and names the address to add and the page to add it on", (_kind, web) => {
    expect(() => readGoogleClient({ callbackUrl: CALLBACK_URL, contents: jsonFileText({ web }) })).toThrow(
      `Add ${CALLBACK_URL} to the authorized redirect URIs of the client on ${AUTH.GOOGLE_CLIENTS_URL}`,
    )
  })

  it.each([
    ["a desktop client", { installed: CLIENT }],
    ["a client whose ID has another format", { web: { ...CLIENT, client_id: "[UPDATE]", redirect_uris: [CALLBACK_URL] } }],
    ["a service account key", { type: "service_account" }],
  ])("refuses %s", (_kind, file) => {
    expect(() => readGoogleClient({ callbackUrl: CALLBACK_URL, contents: jsonFileText(file) })).toThrow(
      "This is not the JSON file of a Google OAuth client of the type Web application.",
    )
  })
})
