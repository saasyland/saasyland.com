import type { Page } from "@playwright/test"
import type * as zod from "zod"

export const pageRecord = async <TRecord>({
  key,
  page,
  schema,
}: {
  readonly key: string
  readonly page: Page
  readonly schema: zod.ZodType<TRecord>
}): Promise<TRecord> => {
  const globals = await page.evaluateHandle(() => globalThis)
  const record = await globals.getProperty(key)

  return schema.parse(await record.jsonValue())
}
