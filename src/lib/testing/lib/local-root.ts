import { globSync, readFileSync, symlinkSync } from "node:fs"
import { join, resolve } from "node:path"

import { DRIZZLE_PROJECT } from "~/src/integrations/drizzle-orm/drizzle.config"

import type { Programs } from "~/src/modules/_core/types/programs"

import { codeUnitOrder } from "~/src/lib/collections/sort-order"
import { localPlatform } from "~/src/lib/local/local-platform"
import { packageManagerExecutable, runCommand } from "~/src/lib/programs/executables"
import { createContentDirectory } from "~/src/lib/testing/lib/content-directory"

const SEED_DIRECTORIES = ["content", "e2e"]
const STATEMENT_BREAKPOINT = "--> statement-breakpoint"

export const createMigratedRoot = async (mode: Parameters<typeof localPlatform>[0]["mode"]): Promise<string> => {
  const root = createContentDirectory({})
  for (const directory of SEED_DIRECTORIES) {
    symlinkSync(resolve(directory), join(root, directory))
  }

  await using platform = await localPlatform({ mode, root })
  const { DB } = platform.env
  const statements = globSync(`${DRIZZLE_PROJECT.out}/*.sql`)
    .toSorted(codeUnitOrder)
    .flatMap((file) => readFileSync(file, "utf8").split(STATEMENT_BREAKPOINT))
  await DB.batch(statements.map((statement) => DB.prepare(statement)))

  return root
}

export const runScript = ({ root, script }: { readonly root: string; readonly script: string }): Programs["commandResult"] =>
  runCommand({ args: [resolve(script)], capture: true, command: packageManagerExecutable(), cwd: root })
