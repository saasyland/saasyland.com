import * as zod from "zod"

import { LOCAL_STATE } from "~/src/platform/local-server"

import { ENVIRONMENT } from "~/src/modules/_core/constants/api"

import { worker } from "~/cloudflare.config"

export const BINDING_TYPE = {
  D1: "d1",
  KV: "kv",
  R2: "r2",
  SECRET: "secret",
  TEXT: "text",
} as const

export const DATABASE_BINDING = "DB"

const LOCAL_FLAG = "--local"
const PERSIST_FLAG = "--persist-to"

const resourceSchema = zod.string()

export const readWorker = (mode: string) => worker({ isPreview: false, mode })

const bindingsOf = (mode: string) => Object.entries(readWorker(mode).env)

export const secretNames = (mode: string): string[] =>
  bindingsOf(mode)
    .filter(([, binding]) => binding.type === BINDING_TYPE.SECRET)
    .map(([name]) => name)

export const textValues = (mode: string): Record<string, string> =>
  Object.fromEntries(bindingsOf(mode).flatMap(([name, binding]) => (binding.type === BINDING_TYPE.TEXT ? [[name, binding.value]] : [])))

export const resourceIds = (mode: string): { readonly binding: string; readonly resource: string }[] =>
  bindingsOf(mode).flatMap(([binding, value]) => {
    if (value.type === BINDING_TYPE.D1 || value.type === BINDING_TYPE.KV) {
      return [{ binding, resource: resourceSchema.parse(value.id) }]
    }

    if (value.type === BINDING_TYPE.R2) {
      return [{ binding, resource: resourceSchema.parse(value.name) }]
    }

    return []
  })

const resourceOf = ({ binding, mode }: { readonly binding: string; readonly mode: string }): string => {
  const resource = resourceIds(mode).find((entry) => entry.binding === binding)?.resource ?? ""
  if (resource.length === 0) {
    throw new Error(`cloudflare.config.ts names no resource for the ${binding} binding in the ${mode} mode`)
  }

  return resource
}

export const bucketName = ({ binding, mode }: { readonly binding: string; readonly mode: string }): string => resourceOf({ binding, mode })

export const databaseId = (mode: string): string => resourceOf({ binding: DATABASE_BINDING, mode })

export const databaseName = (mode: string): string => resourceSchema.parse(readWorker(mode).env[DATABASE_BINDING].name)

export const bucketNames = (binding: string): (readonly [mode: string, bucket: string])[] =>
  Object.values(ENVIRONMENT).map((mode) => [mode, bucketName({ binding, mode })] as const)

const LOCAL_STATE_ARGUMENTS: Readonly<Record<string, readonly string[]>> = {
  [ENVIRONMENT.DEVELOPMENT]: [LOCAL_FLAG],
  [ENVIRONMENT.TEST]: [LOCAL_FLAG, PERSIST_FLAG, LOCAL_STATE.TEST],
}

export const localStateArguments = (mode: string): readonly string[] => LOCAL_STATE_ARGUMENTS[mode] ?? []
