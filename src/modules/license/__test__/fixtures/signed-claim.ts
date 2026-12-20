import * as zod from "zod"

export const signedClaimSchema = zod.object({ expiry: zod.string(), signature: zod.string() })
