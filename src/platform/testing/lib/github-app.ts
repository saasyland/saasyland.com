import { env } from "cloudflare:workers"

const RSA_ALGORITHM = {
  hash: "SHA-256",
  modulusLength: 2048,
  name: "RSASSA-PKCS1-v1_5",
  publicExponent: new Uint8Array([1, 0, 1]),
} as const

export const GITHUB_APP_TEST_SECRETS = { GITHUB_APP_ID: "1000001", GITHUB_APP_INSTALLATION_ID: "2000002" } as const

const SECRET_NAMES = [...Object.keys(GITHUB_APP_TEST_SECRETS), "GITHUB_APP_PRIVATE_KEY"] as const

const generatePrivateKey = async (): Promise<string> => {
  const { privateKey } = await crypto.subtle.generateKey(RSA_ALGORITHM, true, ["sign", "verify"])
  const der = await crypto.subtle.exportKey("pkcs8", privateKey)

  return btoa(String.fromCodePoint(...new Uint8Array(der)))
}

const PRIVATE_KEY = await generatePrivateKey()

export const installGitHubAppSecrets = (): void => {
  Object.assign(env, { ...GITHUB_APP_TEST_SECRETS, GITHUB_APP_PRIVATE_KEY: PRIVATE_KEY })
}

export const removeGitHubAppSecrets = (): void => {
  for (const name of SECRET_NAMES) {
    Reflect.deleteProperty(env, name)
  }
}
