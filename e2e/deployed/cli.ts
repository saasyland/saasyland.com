import { spawn } from "node:child_process"
import { once } from "node:events"
import { mkdir, readFile, readdir, stat } from "node:fs/promises"
import { join, sep } from "node:path"
import process from "node:process"

import { API_ERROR, API_FAILURE, CI_REPOSITORY_VARIABLE, apiZodSchemas } from "@saasyland/stack/api"
import { CLI_NAME, CLI_VARIABLE, CREDENTIALS_STORE, EXIT_CODE } from "@saasyland/stack/cli"
import * as zod from "zod"

import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { CLI_PACKAGE, CLI_PACKAGE_SPEC, PACKAGE_MANAGER } from "~/src/data/cli"
import { SYSTEM_EXECUTABLE, systemExecutable } from "~/src/platform/executables"

import { DEPLOYED_PROJECT } from "~/e2e/playwright.config"
import manifest from "~/package.json" with { type: "json" }

const ENV = systemExecutable({ name: SYSTEM_EXECUTABLE.ENV })

export const CLI_RESULT = {
  ACTIVATED: "activated",
  ALREADY_ACTIVATED: "alreadyActivated",
  DEACTIVATED: "deactivated",
  LICENSE_ACTIVE: "licenseActive",
} as const

export const CLI_ERROR = {
  ...API_ERROR,
  NOT_ACTIVATED: "notActivated",
} as const

const CLI_STATUS = {
  ERROR: "error",
  SUCCESS: "success",
} as const

const CONTRACT_PACKAGE = "@saasyland/stack"

export const PINNED_CLI_SPEC = `${CLI_PACKAGE}@${manifest.dependencies[CONTRACT_PACKAGE]}`

export const publishedCliSpec = (project: string): string => (project === DEPLOYED_PROJECT ? CLI_PACKAGE_SPEC : PINNED_CLI_SPEC)

const CREDENTIALS_PATH = join(CLI_NAME, CREDENTIALS_STORE.FILE)
const PERMISSION_BITS = 0o777
const LAST_LINE_INDEX = -1

const outputSchema = zod.discriminatedUnion("status", [
  zod.object({
    activationId: apiZodSchemas.activationId,
    license: apiZodSchemas.license.optional(),
    machines: zod.array(apiZodSchemas.machine).optional(),
    result: zod.enum(CLI_RESULT),
    status: zod.literal(CLI_STATUS.SUCCESS),
  }),
  zod.object({
    api: apiZodSchemas.error.or(zod.object({ code: zod.literal(API_FAILURE.UNEXPECTED_RESPONSE), status: zod.int() })).optional(),
    reason: zod.string(),
    status: zod.literal(CLI_STATUS.ERROR),
  }),
])

const credentialsSchema = apiZodSchemas.credentials.extend({ activationId: apiZodSchemas.activationId })

export interface Machine {
  readonly cli: string
  readonly env: Readonly<Record<string, string>>
  readonly home: string
}

interface MachineOptions {
  readonly apiUrl: string
  readonly home: string
  readonly licenseKey?: string
  readonly npmCache: string
  readonly project: string
  readonly repository?: string
}

interface CliRun {
  readonly exitCode: number | null
  readonly output: zod.infer<typeof outputSchema>
}

interface StoredCredentials {
  readonly credentials: zod.infer<typeof credentialsSchema>
  readonly mode: number
}

export const createMachine = async ({ apiUrl, home, licenseKey, npmCache, project, repository }: MachineOptions): Promise<Machine> => {
  await mkdir(home, { recursive: true })

  return {
    cli: publishedCliSpec(project),
    env: {
      HOME: home,
      PATH: process.env["PATH"] ?? "",
      [CLI_VARIABLE.API_URL]: apiUrl,
      [CLI_VARIABLE.LOCALE]: I18N.DEFAULT_LOCALE,
      npm_config_cache: npmCache,
      npm_config_update_notifier: String(false),
      ...(licenseKey === undefined ? {} : { [CLI_VARIABLE.LICENSE_KEY]: licenseKey }),
      ...(repository === undefined ? {} : { [CI_REPOSITORY_VARIABLE]: repository }),
    },
    home,
  }
}

const lastLine = (text: string): string => text.trim().split("\n").at(LAST_LINE_INDEX) ?? ""

const isCredentialsFile = (entry: string): boolean => `${sep}${entry}`.endsWith(`${sep}${CREDENTIALS_PATH}`)

const readStoredCredentials = async (file: string): Promise<StoredCredentials> => ({
  credentials: credentialsSchema.parse(JSON.parse(await readFile(file, "utf8"))),
  mode: (await stat(file)).mode & PERMISSION_BITS,
})

export const runCli = async ({ inputs, machine: { cli, env, home } }: { readonly inputs: readonly string[]; readonly machine: Machine }): Promise<CliRun> => {
  const variables = Object.entries(env).map(([name, value]) => `${name}=${value}`)
  const child = spawn(ENV, ["-i", ...variables, PACKAGE_MANAGER.NPM.exec, "--yes", cli, ...inputs, "--json"], { cwd: home })
  const stdout: Buffer[] = []
  const stderr: Buffer[] = []
  child.stdout.on("data", (chunk: Buffer) => stdout.push(chunk))
  child.stderr.on("data", (chunk: Buffer) => stderr.push(chunk))
  const [code] = await once(child, "close")
  const exitCode = zod.int().nullable().parse(code)
  const printed = Buffer.concat(exitCode === EXIT_CODE.SUCCESS ? stdout : stderr).toString("utf8")

  try {
    return { exitCode, output: outputSchema.parse(JSON.parse(lastLine(printed))) }
  } catch {
    throw new Error(`saasyland ${inputs.join(" ")} exited with ${String(exitCode)} and printed:\n${printed}`)
  }
}

export const storedCredentials = async ({ home }: Machine): Promise<StoredCredentials | undefined> => {
  const files = (await readdir(home, { recursive: true })).filter((entry) => isCredentialsFile(entry))
  const [stored] = await Promise.all(files.map(async (file) => readStoredCredentials(join(home, file))))

  return stored
}
