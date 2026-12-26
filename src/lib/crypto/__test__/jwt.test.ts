import { describe, expect, it } from "vite-plus/test"
import * as zod from "zod"

import { readUnverifiedJwtPayload } from "~/src/lib/crypto/jwt"

const schema = zod.object({ email: zod.email() })

const segment = (value: string): string => btoa(value).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "")

const utf8Segment = (claims: Readonly<Record<string, string>>): string => {
  const bytes = new TextEncoder().encode(JSON.stringify(claims))

  return segment(String.fromCodePoint(...bytes))
}

const claimsSchema = zod.object({ name: zod.string() })

describe("readUnverifiedJwtPayload", () => {
  it("reads the address in a token's payload, including base64url characters and beside claims that are not ASCII", () => {
    const email = "ada+test@example.com"
    const payload = utf8Segment({ email, name: "Zoë ???>>>" })

    expect(payload).toMatch(/[-_]/u)
    expect(readUnverifiedJwtPayload({ schema, token: `header.${payload}.signature` })).toStrictEqual({ email })
  })

  it("reads text that is not ASCII as it was written", () => {
    const bytes = String.fromCodePoint(...new TextEncoder().encode(JSON.stringify({ name: "Zoë Łukasz 太郎" })))

    expect(readUnverifiedJwtPayload({ schema: claimsSchema, token: `header.${segment(bytes)}.signature` })).toStrictEqual({
      name: "Zoë Łukasz 太郎",
    })
  })

  it.each([
    "",
    "header",
    "header.not-base64!.signature",
    `header.${segment("not json")}.signature`,
    `header.${segment('{"email":4}')}.signature`,
  ])("reads nothing from %j", (token) => {
    expect(readUnverifiedJwtPayload({ schema, token })).toBeUndefined()
  })
})
