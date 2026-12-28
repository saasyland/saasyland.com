import type { QueryClient } from "@tanstack/react-query"

import { HTTP } from "~/src/modules/_core/constants/http"
import { withUtf8Charset } from "~/src/modules/_core/utils/content-type"
import { COURSE } from "~/src/modules/course/course.constants"
import { VIDEO } from "~/src/modules/video/video.constants"
import type { Video } from "~/src/modules/video/video.types"

const MEDIA_FILE_RULES = [
  { contentType: HTTP.CONTENT_TYPE.HLS_PLAYLIST, pattern: /^(?:master|[\da-z]+\/index)\.m3u8$/u },
  { contentType: HTTP.CONTENT_TYPE.MP4, pattern: /^[\da-z]+\/init_\d+\.mp4$/u },
  { contentType: HTTP.CONTENT_TYPE.MP4_SEGMENT, pattern: /^[\da-z]+\/seg-\d+\.m4s$/u },
  { contentType: HTTP.CONTENT_TYPE.WEBP, pattern: /^(?:poster(?:-\d+)?|storyboard)\.webp$/u },
  { contentType: withUtf8Charset(HTTP.CONTENT_TYPE.VTT), pattern: /^(?:storyboard|captions\/[a-z]{2}-[A-Z]{2})\.vtt$/u },
] as const

export const mediaContentType = (file: string): string | undefined =>
  MEDIA_FILE_RULES.find(({ pattern }) => pattern.test(file))?.contentType

export const videoDirectory = (videoId: Video["select"]["id"]): string => `${VIDEO.KEY_PREFIX}/${videoId}/`

export const videoObjectKey = ({ file, videoId }: { readonly file: string; readonly videoId: Video["select"]["id"] }): string =>
  `${videoDirectory(videoId)}${file}`

export const refreshVideoLibrary = (queryClient: QueryClient) =>
  Promise.all([
    queryClient.invalidateQueries({ queryKey: COURSE.QUERY_KEYS.ALL }),
    queryClient.invalidateQueries({ queryKey: VIDEO.QUERY_KEYS.ALL }),
  ])
