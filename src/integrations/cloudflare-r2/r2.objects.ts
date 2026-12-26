import * as zod from "zod"

import { runCf } from "~/src/integrations/cloudflare-workers/workers.cli"

import type { Environment } from "~/src/modules/_core/constants/api"

import { PROCESS_OUTPUT } from "~/src/lib/programs/executables"

interface Bucket {
  readonly bucket: string
  readonly environment: Environment
}

interface StoredObject extends Bucket {
  readonly key: string
}

const listedObjectsSchema = zod.array(zod.object({ etag: zod.string(), key: zod.string(), size: zod.number() }))

export const downloadObject = async ({ bucket, environment, file, key }: StoredObject & { readonly file: string }): Promise<void> => {
  await runCf({ command: ["r2", "objects", "get", key], environment, options: ["--bucket-name", bucket], stdout: { file } })
}

export const uploadObject = async ({
  bucket,
  environment,
  file,
  key,
  type,
}: StoredObject & { readonly file: string; readonly type: string }): Promise<void> => {
  await runCf({
    command: ["r2", "objects", "put", key],
    environment,
    options: ["--bucket-name", bucket, "--file", file, "--content-type", type],
  })
}

export const deleteObject = async ({ bucket, environment, key }: StoredObject): Promise<void> => {
  await runCf({ command: ["r2", "objects", "delete", key], environment, options: ["--bucket-name", bucket, "--force"] })
}

export const listObjects = async ({ bucket, environment, prefix }: Bucket & { readonly prefix: string }) => {
  const objects = await runCf({
    command: ["r2", "objects", "list"],
    environment,
    options: ["--bucket-name", bucket, "--prefix", prefix],
    stdout: PROCESS_OUTPUT.CAPTURE,
  })

  return listedObjectsSchema.parse(JSON.parse(objects))
}
