import { STATIC_FILES } from "~/src/modules/_core/constants/static-files"
import { VIDEO } from "~/src/modules/video/video.constants"
import type { Video } from "~/src/modules/video/video.types"

import { signHmac, verifyHmac } from "~/src/lib/crypto/hmac"
import { isUnexpired, signedExpiry } from "~/src/lib/crypto/signed-expiry"

const signedMessage = ({ expires, videoId }: { readonly expires: string; readonly videoId: Video["select"]["id"] }): string =>
  `${videoId}.${expires}`

export const createPlayback = async ({
  now,
  secret,
  video,
}: {
  readonly now: number
  readonly secret: string
  readonly video: Pick<Video["select"], "captionLocales" | "id">
}) => {
  const expires = signedExpiry({ now, ttlSeconds: VIDEO.PLAYBACK.TTL_SECONDS })
  const signature = await signHmac({ info: VIDEO.PLAYBACK.SIGNING_INFO, message: signedMessage({ expires, videoId: video.id }), secret })
  const base = `${STATIC_FILES.PATH_PREFIX.MEDIA}/${expires}.${signature}/${video.id}`

  return {
    captions: video.captionLocales.map((locale) => ({ locale, src: `${base}/captions/${locale}.vtt` })),
    poster: `${base}/${VIDEO.FILES.POSTER}`,
    posterSmall: `${base}/${VIDEO.FILES.POSTER_SMALL}`,
    src: `${base}/${VIDEO.FILES.MASTER_PLAYLIST}`,
    storyboard: `${base}/${VIDEO.FILES.STORYBOARD_TRACK}`,
  }
}

export const verifyPlayback = async ({
  expires,
  now,
  secret,
  signature,
  videoId,
}: {
  readonly expires: string
  readonly now: number
  readonly secret: string
  readonly signature: string
  readonly videoId: Video["select"]["id"]
}): Promise<boolean> =>
  isUnexpired({ expires, now }) &&
  (await verifyHmac({ info: VIDEO.PLAYBACK.SIGNING_INFO, message: signedMessage({ expires, videoId }), secret, signature }))
