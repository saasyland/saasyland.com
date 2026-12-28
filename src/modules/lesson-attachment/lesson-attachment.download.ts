import { STATIC_FILES } from "~/src/modules/_core/constants/static-files"
import { LESSON_ATTACHMENT } from "~/src/modules/lesson-attachment/lesson-attachment.constants"
import type { LessonAttachment } from "~/src/modules/lesson-attachment/lesson-attachment.types"
import { attachmentFileNameOf, attachmentObjectKey } from "~/src/modules/lesson-attachment/lesson-attachment.utils"

import { signHmac, verifyHmac } from "~/src/lib/crypto/hmac"
import { isUnexpired, signedExpiry } from "~/src/lib/crypto/signed-expiry"

export const SIGNED_DOWNLOAD_PATH = new URLPattern({
  pathname: String.raw`${STATIC_FILES.PATH_PREFIX.LESSON_ATTACHMENT}/:expires([0-9a-z]{1,10}).:signature([0-9a-f]{64})/:attachmentId([0-9a-f\-]{36})/:fileName([\w.\-]+)`,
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
  const expires = signedExpiry({ now, ttlSeconds: LESSON_ATTACHMENT.DOWNLOAD_TTL_SECONDS })
  const signature = await signHmac({ info: LESSON_ATTACHMENT.SIGNING_INFO, message: signedMessage({ expires, objectKey }), secret })

  return `${STATIC_FILES.PATH_PREFIX.LESSON_ATTACHMENT}/${expires}.${signature}/${attachmentId}/${attachmentFileNameOf(objectKey)}`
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
    info: LESSON_ATTACHMENT.SIGNING_INFO,
    message: signedMessage({ expires, objectKey: attachmentObjectKey({ attachmentId, fileName }) }),
    secret,
    signature,
  }))
