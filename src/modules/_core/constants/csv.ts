import { CONTENT_TYPE } from "~/src/modules/_core/constants/api"
import { withUtf8Charset } from "~/src/modules/_core/utils/content-type"

export const CSV_MEDIA_TYPE = withUtf8Charset(CONTENT_TYPE.CSV)
