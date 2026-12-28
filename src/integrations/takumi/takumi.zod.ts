import * as zod from "zod"

const codePoints = zod.object({ first: zod.string(), last: zod.string().optional() })

const fontFace = zod.object({ family: zod.string(), unicodeRange: zod.string().optional(), url: zod.string() })

const fontFaceBlock = zod.object({ body: zod.string() })

export const takumiZodSchemas = {
  codePoints,
  fontFace,
  fontFaceBlock,
}
