import { readFile } from "node:fs/promises"

type R2Binding = {
  [Binding in keyof Cloudflare.Env]-?: Cloudflare.Env[Binding] extends R2Bucket ? Binding : never
}[keyof Cloudflare.Env]

export interface SeedObject {
  readonly binding: R2Binding
  readonly file: string
  readonly key: string
  readonly metadata: Readonly<Record<string, string>>
  readonly type: string
}

export interface TestSeed {
  readonly objects: readonly SeedObject[]
  readonly statements: readonly string[]
}

export const applySeed = async ({
  env,
  seed: { objects, statements },
}: {
  readonly env: Cloudflare.Env
  readonly seed: TestSeed
}): Promise<number> => {
  await env.DB.batch(statements.map((statement) => env.DB.prepare(statement)))
  await Promise.all(
    objects.map(async ({ binding, file, key, metadata, type }) =>
      env[binding].put(key, await readFile(file), { customMetadata: metadata, httpMetadata: { contentType: type } }),
    ),
  )

  return statements.length
}

export const literal = (value: string): string => `'${value.replaceAll("'", "''")}'`

export const json = (value: object): string => literal(JSON.stringify(value))
