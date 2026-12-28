import process from "node:process"

import { readTags, releaseTag } from "~/src/lib/ci/release"
import { runProgram, scriptArguments } from "~/src/lib/programs/executables"

export const chooseReleaseTag = (root = process.cwd()): void => {
  const [commit] = scriptArguments()

  if (commit) {
    const tags = readTags(root)

    process.stdout.write(`tag=${releaseTag({ commit, deployedAt: new Date(), tags })}\n`)

    return
  }

  throw new Error("Usage: bun src/lib/ci/choose-release-tag.ts <commit to deploy>")
}

runProgram({ main: chooseReleaseTag, meta: import.meta })
