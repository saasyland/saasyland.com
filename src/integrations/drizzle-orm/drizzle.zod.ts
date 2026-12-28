import * as zod from "zod"

import { DRIZZLE } from "~/src/integrations/drizzle-orm/drizzle.constants"

const credential = zod.string().default("")

const d1HttpEnvironment = zod
  .object({
    [DRIZZLE.D1_HTTP_VARIABLES.ACCOUNT_ID]: credential,
    [DRIZZLE.D1_HTTP_VARIABLES.DATABASE_ID]: credential,
    [DRIZZLE.D1_HTTP_VARIABLES.TOKEN]: credential,
  })
  .transform((environment) => ({
    accountId: environment[DRIZZLE.D1_HTTP_VARIABLES.ACCOUNT_ID],
    databaseId: environment[DRIZZLE.D1_HTTP_VARIABLES.DATABASE_ID],
    token: environment[DRIZZLE.D1_HTTP_VARIABLES.TOKEN],
  }))

const localEnvironment = zod
  .object({ [DRIZZLE.LOCAL_DATABASE_FILE_VARIABLE]: zod.string().min(1) })
  .transform((environment) => ({ url: environment[DRIZZLE.LOCAL_DATABASE_FILE_VARIABLE] }))

export const drizzleZodSchemas = {
  d1HttpEnvironment,
  localEnvironment,
}
