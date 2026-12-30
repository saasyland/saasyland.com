import { env } from "cloudflare:workers"

export const cacheValue = ({ key, value }: { readonly key: string; readonly value: number | object | string }): Promise<void> =>
  env.CACHE.put(key, JSON.stringify(value))
