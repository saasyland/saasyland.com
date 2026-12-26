import { MEDIA_PATH_PREFIX } from "~/src/modules/_core/constants/static-files"
import { PLAYBACK_SIGNING_INFO, PLAYBACK_TTL_SECONDS, VIDEO_FILES } from "~/src/modules/video/video.constants"
import type { Video } from "~/src/modules/video/video.types"

import { signHmac, verifyHmac } from "~/src/lib/crypto/hmac"
import { isUnexpired, signedExpiry } from "~/src/lib/crypto/signed-expiry"

const signedMessage = ({ expires, videoId }: { readonly expires: string; readonly videoId: string }): string => `${videoId}.${expires}`

interface PlaybackGrant {
  readonly now: number
  readonly secret: string
  readonly video: Pick<Video["select"], "captionLocales" | "id">
}

export const createPlayback = async ({ now, secret, video }: PlaybackGrant) => {
  const expires = signedExpiry({ now, ttlSeconds: PLAYBACK_TTL_SECONDS })
  const signature = await signHmac({ info: PLAYBACK_SIGNING_INFO, message: signedMessage({ expires, videoId: video.id }), secret })
  const base = `${MEDIA_PATH_PREFIX}/${expires}.${signature}/${video.id}`

  return {
    captions: video.captionLocales.map((locale) => ({ locale, src: `${base}/captions/${locale}.vtt` })),
    poster: `${base}/${VIDEO_FILES.POSTER}`,
    posterSmall: `${base}/${VIDEO_FILES.POSTER_SMALL}`,
    src: `${base}/${VIDEO_FILES.MASTER_PLAYLIST}`,
    storyboard: `${base}/${VIDEO_FILES.STORYBOARD_TRACK}`,
  }
}

interface PlaybackClaim {
  readonly expires: string
  readonly now: number
  readonly secret: string
  readonly signature: string
  readonly videoId: string
}

export const verifyPlayback = async ({ expires, now, secret, signature, videoId }: PlaybackClaim): Promise<boolean> =>
  isUnexpired({ expires, now }) &&
  (await verifyHmac({ info: PLAYBACK_SIGNING_INFO, message: signedMessage({ expires, videoId }), secret, signature }))
