import * as zod from "zod"

const signInResponse = zod.object({ url: zod.url() })

export const liveSiteZodSchemas = {
  signInResponse,
}
