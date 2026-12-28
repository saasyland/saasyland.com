import * as zod from "zod"

const answer = <TRow>(row: zod.ZodType<TRow>) => zod.object({ data: zod.array(row) })

const count = zod.coerce.number()

const bucketRow = zod.object({ bucket: zod.string(), checkouts: count, signUps: count, views: count, visits: count })

const countryRow = zod.object({ country: zod.string(), visits: count }).transform((row) => ({ ...row, id: row.country }))

const credentials = zod.object({
  CLOUDFLARE_ACCOUNT_ID: zod.string().min(1),
  CLOUDFLARE_ANALYTICS_TOKEN: zod.string().min(1),
})

const pageRow = zod.object({ page: zod.string(), views: count }).transform((row) => ({ ...row, id: row.page }))

const sourceRow = zod
  .object({ campaign: zod.string(), source: zod.string(), visits: count })
  .transform((row) => ({ ...row, id: `${row.source} ${row.campaign}` }))

export const analyticsEngineZodSchemas = {
  answer,
  bucketRow,
  countryRow,
  credentials,
  pageRow,
  sourceRow,
}
