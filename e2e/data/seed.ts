import { readFile } from "node:fs/promises"

import type { E2e } from "~/e2e/e2e.types"

export const applySeed = async ({
  env,
  seed: { objects, statements },
}: {
  readonly env: Cloudflare.Env
  readonly seed: E2e["seed"]
}): Promise<number> => {
  await env.DB.batch(statements.map((statement) => env.DB.prepare(statement)))
  await Promise.all(
    objects.map(async ({ binding, file, key, metadata, type }) =>
      env[binding].put(key, await readFile(file), { customMetadata: metadata, httpMetadata: { contentType: type } }),
    ),
  )

  return statements.length
}

export const SQL_NULL = "NULL"

export const literal = (value?: string | null): string => (value ? `'${value.replaceAll("'", "''")}'` : SQL_NULL)

export const json = (value: object): string => literal(JSON.stringify(value))
