import * as zod from "zod"

import { localStateArguments } from "~/src/platform/cloudflare-config"
import type { D1Environment } from "~/src/platform/d1-execute"
import {
  EXECUTABLE_VARIABLE,
  PROCESS_OUTPUT,
  SUCCESS_EXIT_CODE,
  configuredExecutable,
  runOrThrow,
  runProcess,
} from "~/src/platform/executables"

interface Bucket {
  readonly bucket: string
  readonly environment: D1Environment
}

interface StoredObject extends Bucket {
  readonly key: string
}

const listedObjectsSchema = zod.array(zod.object({ etag: zod.string(), key: zod.string(), size: zod.number() }))

const r2Objects = ({
  args = [],
  bucket,
  command,
  environment,
  keys,
}: Bucket & {
  readonly args?: readonly string[]
  readonly command: string
  readonly keys: readonly string[]
}): string[] => ["exec", "cf", "r2", "objects", command, ...keys, "--bucket-name", bucket, ...args, ...localStateArguments(environment)]

export const downloadObject = async ({ file, key, ...bucket }: StoredObject & { readonly file: string }): Promise<void> => {
  const { status } = await runProcess({
    args: r2Objects({ ...bucket, command: "get", keys: [key] }),
    command: configuredExecutable(EXECUTABLE_VARIABLE.VP),
    stdout: { file },
  })
  if (status === SUCCESS_EXIT_CODE) {
    return
  }

  throw new Error(`cf r2 objects get failed: ${bucket.bucket}/${key}`)
}

export const uploadObject = ({
  file,
  key,
  type,
  ...bucket
}: StoredObject & { readonly file: string; readonly type: string }): Promise<void> =>
  runOrThrow({
    args: r2Objects({ ...bucket, args: ["--file", file, "--content-type", type], command: "put", keys: [key] }),
    program: configuredExecutable(EXECUTABLE_VARIABLE.VP),
  })

export const deleteObject = ({ key, ...bucket }: StoredObject): Promise<void> =>
  runOrThrow({
    args: r2Objects({ ...bucket, args: ["--force"], command: "delete", keys: [key] }),
    program: configuredExecutable(EXECUTABLE_VARIABLE.VP),
  })

export const listObjects = async ({
  prefix,
  ...bucket
}: Bucket & { readonly prefix: string }): Promise<zod.infer<typeof listedObjectsSchema>> => {
  const { status, stdout } = await runProcess({
    args: r2Objects({ ...bucket, args: ["--prefix", prefix], command: "list", keys: [] }),
    command: configuredExecutable(EXECUTABLE_VARIABLE.VP),
    stdout: PROCESS_OUTPUT.CAPTURE,
  })
  if (status === SUCCESS_EXIT_CODE) {
    return listedObjectsSchema.parse(JSON.parse(stdout))
  }

  throw new Error(`cf r2 objects list failed: ${bucket.bucket}/${prefix}`)
}
