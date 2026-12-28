import { API_LIMIT } from "@saasyland/stack/api"

import { STATIC_FILES } from "~/src/modules/_core/constants/static-files"
import { TIME } from "~/src/modules/_core/constants/time"
import { LICENSE } from "~/src/modules/license/license.constants"

import { signHmac, verifyHmac } from "~/src/lib/crypto/hmac"

export const SIGNED_BUNDLE_PATH = new URLPattern({
  pathname: `${STATIC_FILES.PATH_PREFIX.BUNDLE}/:expiry([0-9a-z]{1,10}).:signature([0-9a-f]{64})/:version${LICENSE.BUNDLE.ARCHIVE_EXTENSION}`,
})

const signedMessage = ({ expiry, version }: { readonly expiry: string; readonly version: string }): string => `${version}.${expiry}`

export const bundleObjectKey = (version: string): string => `${version}${LICENSE.BUNDLE.ARCHIVE_EXTENSION}`

export const signBundle = async ({
  host,
  now,
  secret,
  version,
}: {
  readonly host: string
  readonly now: number
  readonly secret: string
  readonly version: string
}) => {
  const expires = Math.floor(now / TIME.MILLISECONDS_PER_SECOND) + API_LIMIT.BUNDLE_URL_TTL_SECONDS
  const expiry = expires.toString(LICENSE.BUNDLE.EXPIRY_RADIX)
  const signature = await signHmac({ info: LICENSE.BUNDLE.SIGNING_INFO, message: signedMessage({ expiry, version }), secret })

  return {
    expiresAt: new Date(expires * TIME.MILLISECONDS_PER_SECOND).toISOString(),
    url: `https://${host}${STATIC_FILES.PATH_PREFIX.BUNDLE}/${expiry}.${signature}/${bundleObjectKey(version)}`,
  }
}

export const verifyBundle = async ({
  expiry,
  now,
  secret,
  signature,
  version,
}: {
  readonly expiry: string
  readonly now: number
  readonly secret: string
  readonly signature: string
  readonly version: string
}): Promise<boolean> =>
  Number.parseInt(expiry, LICENSE.BUNDLE.EXPIRY_RADIX) * TIME.MILLISECONDS_PER_SECOND > now &&
  (await verifyHmac({ info: LICENSE.BUNDLE.SIGNING_INFO, message: signedMessage({ expiry, version }), secret, signature }))
