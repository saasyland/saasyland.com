import { LESSON_ATTACHMENT_PATH_PREFIX } from "~/src/modules/_core/constants/static-files"
import {
  LESSON_ATTACHMENT_DOWNLOAD_TTL_SECONDS,
  LESSON_ATTACHMENT_SIGNING_INFO,
} from "~/src/modules/lesson-attachment/lesson-attachment.constants"
import { attachmentFileNameOf, attachmentObjectKey } from "~/src/modules/lesson-attachment/lesson-attachment.files"
import type { LessonAttachment } from "~/src/modules/lesson-attachment/lesson-attachment.types"

import { signHmac, verifyHmac } from "~/src/lib/crypto/hmac"
import { isUnexpired, signedExpiry } from "~/src/lib/crypto/signed-expiry"

export const SIGNED_DOWNLOAD_PATH = new URLPattern({
  pathname: String.raw`${LESSON_ATTACHMENT_PATH_PREFIX}/:expires([0-9a-z]{1,10}).:signature([0-9a-f]{64})/:attachmentId([0-9a-f\-]{36})/:fileName([\w.\-]+)`,
})

const signedMessage = ({ expires, objectKey }: { readonly expires: string; readonly objectKey: string }): string =>
  `${objectKey}.${expires}`

export const signDownload = async ({
  attachmentId,
  now,
  objectKey,
  secret,
}: {
  readonly attachmentId: LessonAttachment["select"]["id"]
  readonly now: number
  readonly objectKey: string
  readonly secret: string
}): Promise<string> => {
  const expires = signedExpiry({ now, ttlSeconds: LESSON_ATTACHMENT_DOWNLOAD_TTL_SECONDS })
  const signature = await signHmac({ info: LESSON_ATTACHMENT_SIGNING_INFO, message: signedMessage({ expires, objectKey }), secret })

  return `${LESSON_ATTACHMENT_PATH_PREFIX}/${expires}.${signature}/${attachmentId}/${attachmentFileNameOf(objectKey)}`
}

export const verifyDownload = async ({
  attachmentId,
  expires,
  fileName,
  now,
  secret,
  signature,
}: {
  readonly attachmentId: LessonAttachment["select"]["id"]
  readonly expires: string
  readonly fileName: string
  readonly now: number
  readonly secret: string
  readonly signature: string
}): Promise<boolean> =>
  isUnexpired({ expires, now }) &&
  (await verifyHmac({
    info: LESSON_ATTACHMENT_SIGNING_INFO,
    message: signedMessage({ expires, objectKey: attachmentObjectKey({ attachmentId, fileName }) }),
    secret,
    signature,
  }))
