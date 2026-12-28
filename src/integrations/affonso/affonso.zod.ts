import * as zod from "zod"

const referral = zod.string().regex(/^[\w-]{1,128}$/u)

export const affonsoZodSchemas = {
  referral,
}
