import { HTTP } from "~/src/modules/_core/constants/http"
import { withUtf8Charset } from "~/src/modules/_core/utils/content-type"

export const CSV = {
  BYTE_ORDER_MARK: "﻿",
  FORMULA_START: /^[\t\r+=@-]/u,
  LINE_BREAK: "\r\n",
  MEDIA_TYPE: withUtf8Charset(HTTP.CONTENT_TYPE.CSV),
  NEEDS_QUOTES: /[",\r\n]/u,
  QUOTE: /"/gu,
} as const
