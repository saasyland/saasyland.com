import { mkdir, readFile, writeFile } from "node:fs/promises"
import { dirname } from "node:path"
import process from "node:process"
import { parseEnv } from "node:util"

import { secretNames } from "~/src/integrations/cloudflare-workers/workers.config"

import { DEPLOY_SECRETS } from "~/src/modules/_core/constants/deploy-secrets"
import { ENVIRONMENT } from "~/src/modules/_core/constants/environment"

import { readDeploySecrets } from "~/src/lib/deploy/deploy-secrets"
import { jsonFileText } from "~/src/lib/encoding/json-file"
import { scriptArguments } from "~/src/lib/programs/executables"

const [environment] = scriptArguments()

if (environment !== ENVIRONMENT.NAME.PREVIEW && environment !== ENVIRONMENT.NAME.PRODUCTION) {
  throw new Error(`Expected ${ENVIRONMENT.NAME.PREVIEW} or ${ENVIRONMENT.NAME.PRODUCTION}`)
}

const environmentFile = `.env.${environment}`
const secretsFile = `.cloudflare/secrets.${environment}.json`

const names = secretNames(environment)
const values = parseEnv(await readFile(environmentFile, "utf8"))
const deploySecrets = readDeploySecrets({ file: environmentFile, names, values })

await mkdir(dirname(secretsFile), { recursive: true })
await writeFile(secretsFile, jsonFileText(deploySecrets), { mode: DEPLOY_SECRETS.FILE_MODE })

process.stdout.write(`Wrote the ${names.length} secrets cloudflare.config.ts declares for ${environment} to ${secretsFile}.\n`)
