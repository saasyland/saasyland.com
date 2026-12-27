import { CONTENT_TYPE } from "~/src/modules/_core/constants/api"
import { withUtf8Charset } from "~/src/modules/_core/utils/content-type"
import { VIDEO_KEY_PREFIX } from "~/src/modules/video/video.constants"
import type { Video } from "~/src/modules/video/video.types"

const MEDIA_FILE_RULES = [
  { contentType: CONTENT_TYPE.HLS_PLAYLIST, pattern: /^(?:master|[\da-z]+\/index)\.m3u8$/u },
  { contentType: CONTENT_TYPE.MP4, pattern: /^[\da-z]+\/init_\d+\.mp4$/u },
  { contentType: CONTENT_TYPE.MP4_SEGMENT, pattern: /^[\da-z]+\/seg-\d+\.m4s$/u },
  { contentType: CONTENT_TYPE.WEBP, pattern: /^(?:poster(?:-\d+)?|storyboard)\.webp$/u },
  { contentType: withUtf8Charset(CONTENT_TYPE.VTT), pattern: /^(?:storyboard|captions\/[a-z]{2}-[A-Z]{2})\.vtt$/u },
] as const

export const mediaContentType = (file: string): string | undefined =>
  MEDIA_FILE_RULES.find(({ pattern }) => pattern.test(file))?.contentType

export const videoDirectory = (videoId: Video["select"]["id"]): string => `${VIDEO_KEY_PREFIX}/${videoId}/`

export const videoObjectKey = ({ file, videoId }: { readonly file: string; readonly videoId: Video["select"]["id"] }): string =>
  `${videoDirectory(videoId)}${file}`
