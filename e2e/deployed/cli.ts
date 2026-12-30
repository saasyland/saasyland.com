import { API_ERROR, CI_REPOSITORY_VARIABLE } from "@saasyland/stack/api"
import { CLI_NAME, CLI_VARIABLE, CREDENTIALS_STORE, EXIT_CODE } from "@saasyland/stack/cli"
import { spawn } from "node:child_process"
import { once } from "node:events"
import { mkdir, readdir, stat } from "node:fs/promises"
import { join, sep } from "node:path"
import process from "node:process"
import type * as zod from "zod"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { CLI } from "~/src/modules/_core/constants/cli"
import { PROGRAMS } from "~/src/modules/_core/constants/programs"
import { programsZodSchemas } from "~/src/modules/_core/zod/programs"

import { attempt } from "~/src/lib/errors/result"
import { systemExecutable } from "~/src/lib/programs/executables"
import { readJson } from "~/src/lib/programs/read-json"

import type { E2e } from "~/e2e/e2e.types"
import { e2eZodSchemas } from "~/e2e/e2e.zod"
import { DEPLOYED_PROJECT } from "~/e2e/playwright.config"
import manifest from "~/package.json" with { type: "json" }

const ENV = systemExecutable({ name: PROGRAMS.SYSTEM.ENV })

export const CLI_ERROR = {
  ...API_ERROR,
  NOT_ACTIVATED: "notActivated",
} as const

export const PINNED_CLI_SPEC = `${CLI.PACKAGE}@${manifest.dependencies[CLI.CONTRACT_PACKAGE]}`

export const publishedCliSpec = (project: string): string => (project === DEPLOYED_PROJECT ? CLI.RELEASE.SPEC : PINNED_CLI_SPEC)

const CREDENTIALS_PATH = join(CLI_NAME, CREDENTIALS_STORE.FILE)
const PERMISSION_MODES = 0o1000
const LAST_LINE_INDEX = -1

interface StoredCredentials {
  readonly credentials: zod.infer<typeof e2eZodSchemas.credentials>
  readonly mode: number
}

export const createMachine = async ({
  apiUrl,
  ci,
  home,
  npmCache,
  project,
}: {
  readonly apiUrl: string
  readonly ci?: { readonly licenseKey: string; readonly repository: string }
  readonly home: string
  readonly npmCache: string
  readonly project: string
}): Promise<E2e["machine"]> => {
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
      ...(ci ? { [CI_REPOSITORY_VARIABLE]: ci.repository, [CLI_VARIABLE.LICENSE_KEY]: ci.licenseKey } : {}),
    },
    home,
  }
}

const lastLine = (text: string): string => text.trim().split("\n").at(LAST_LINE_INDEX) ?? ""

const isCredentialsFile = (entry: string): boolean => `${sep}${entry}`.endsWith(`${sep}${CREDENTIALS_PATH}`)

const readStoredCredentials = async (file: string): Promise<StoredCredentials> => {
  const stats = await stat(file)

  return {
    credentials: readJson({ path: file, schema: e2eZodSchemas.credentials }),
    mode: stats.mode % PERMISSION_MODES,
  }
}

export const runCli = async ({
  inputs,
  machine: { cli, env, home },
}: {
  readonly inputs: readonly string[]
  readonly machine: E2e["machine"]
}) => {
  const variables = Object.entries(env).map(([name, value]) => `${name}=${value}`)
  const child = spawn(ENV, ["-i", ...variables, CLI.PACKAGE_MANAGER.NPM.exec, "--yes", cli, ...inputs, "--json"], { cwd: home })
  const stdout: Buffer[] = []
  const stderr: Buffer[] = []
  child.stdout.on("data", (chunk: Buffer) => {
    stdout.push(chunk)
  })
  child.stderr.on("data", (chunk: Buffer) => {
    stderr.push(chunk)
  })
  const [exitCode] = programsZodSchemas.closeEvent.parse(await once(child, "close"))
  const printed = Buffer.concat(exitCode === EXIT_CODE.SUCCESS ? stdout : stderr).toString("utf8")

  const output = attempt(() => e2eZodSchemas.cliOutput.parse(JSON.parse(lastLine(printed))))
  if (output.ok) {
    return { exitCode, output: output.value }
  }

  throw new Error(`saasyland ${inputs.join(" ")} exited with ${exitCode} and printed:\n${printed}`, { cause: output.error })
}

export const storedCredentials = async ({ home }: E2e["machine"]): Promise<StoredCredentials | undefined> => {
  const homeFiles = await readdir(home, { recursive: true })
  const files = homeFiles.filter((entry) => isCredentialsFile(entry))
  const [stored] = await Promise.all(files.map((file) => readStoredCredentials(join(home, file))))

  return stored
}
