import type { rateLimit } from "~/src/modules/rate-limit/rate-limit.schema"
import type { consumeRateLimit } from "~/src/modules/rate-limit/rate-limit.server"

export interface RateLimit {
  select: typeof rateLimit.$inferSelect
  insert: typeof rateLimit.$inferInsert
  input: Pick<RateLimit["select"], "key"> & { readonly limit: number; readonly windowSeconds: number }
  lock: { readonly ATTEMPTS: number; readonly KIND: string; readonly POLL_MS: number; readonly SECONDS: number }
  decision: Awaited<ReturnType<typeof consumeRateLimit>>
}
