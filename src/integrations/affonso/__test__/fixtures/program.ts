import { env } from "cloudflare:workers"

import { affonsoProgramQuery } from "~/src/integrations/affonso/affonso.program"

import { executeQuery } from "~/src/lib/testing/lib/query"

export const TEST_PROGRAM_ID = "cmh7q6ayf0000jz08program"

export const readAffonsoProgram = (): Promise<string | undefined> => {
  env.AFFONSO_PROGRAM_ID = TEST_PROGRAM_ID

  return executeQuery(affonsoProgramQuery)
}
