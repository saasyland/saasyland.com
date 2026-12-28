import { fromHex } from "~/src/lib/crypto/hex"

const encoder = new TextEncoder()
const keys = new Map<string, Promise<CryptoKey>>()

interface Purpose {
  readonly info: string
  readonly secret: string
}

interface Signed extends Purpose {
  readonly message: string
}

const deriveKey = async ({ info, secret }: Purpose): Promise<CryptoKey> => {
  const material = await crypto.subtle.importKey("raw", encoder.encode(secret), "HKDF", false, ["deriveKey"])

  return crypto.subtle.deriveKey(
    { hash: "SHA-256", info: encoder.encode(info), name: "HKDF", salt: new Uint8Array() },
    material,
    { hash: "SHA-256", name: "HMAC" },
    false,
    ["sign", "verify"],
  )
}

const purposeKey = ({ info, secret }: Purpose): Promise<CryptoKey> => {
  const id = JSON.stringify([info, secret])

  const existing = keys.get(id)
  if (existing) {
    return existing
  }

  const key = deriveKey({ info, secret })
  keys.set(id, key)

  return key
}

export const signHmac = async ({ message, ...purpose }: Signed): Promise<string> => {
  const signature = await crypto.subtle.sign("HMAC", await purposeKey(purpose), encoder.encode(message))

  return new Uint8Array(signature).toHex()
}

export const verifyHmac = async ({ message, signature, ...purpose }: Signed & { readonly signature: string }): Promise<boolean> =>
  crypto.subtle.verify("HMAC", await purposeKey(purpose), fromHex(signature), encoder.encode(message))
