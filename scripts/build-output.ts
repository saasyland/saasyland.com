import { getWorkerAssetsDir, getWorkerBundleDir } from "@cloudflare/build-output-utils"
import { relative } from "node:path"
import process from "node:process"

const PROJECT_ROOT = process.cwd()

export const CLIENT_DIR = relative(PROJECT_ROOT, getWorkerAssetsDir(PROJECT_ROOT))

export const SERVER_DIR = relative(PROJECT_ROOT, getWorkerBundleDir(PROJECT_ROOT))
