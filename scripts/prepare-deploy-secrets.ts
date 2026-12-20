import { mkdir, readFile, writeFile } from "node:fs/promises"
import { dirname } from "node:path"
import process from "node:process"
import { parseEnv } from "node:util"

import { secretNames } from "~/src/platform/cloudflare-config"
import { readDeploySecrets } from "~/src/platform/deploy-secrets"
import { OWNER_ONLY } from "~/src/platform/environment-file"
import { scriptArguments } from "~/src/platform/executables"

import { ENVIRONMENT } from "~/src/modules/_core/constants/api"

const [environment] = scriptArguments()

if (environment !== ENVIRONMENT.PREVIEW && environment !== ENVIRONMENT.PRODUCTION) {
  throw new Error(`Expected ${ENVIRONMENT.PREVIEW} or ${ENVIRONMENT.PRODUCTION}`)
}

const environmentFile = `.env.${environment}`
const secretsFile = `.cloudflare/secrets.${environment}.json`

const names = secretNames(environment)
const values = parseEnv(await readFile(environmentFile, "utf8"))
const deploySecrets = readDeploySecrets({ file: environmentFile, names, values })

await mkdir(dirname(secretsFile), { recursive: true })
await writeFile(secretsFile, JSON.stringify(deploySecrets), { mode: OWNER_ONLY })

process.stdout.write(`Wrote the ${String(names.length)} secrets cloudflare.config.ts declares for ${environment} to ${secretsFile}.\n`)
