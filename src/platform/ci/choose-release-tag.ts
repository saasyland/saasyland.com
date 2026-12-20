import process from "node:process"

import { runProgram, scriptArguments } from "~/src/platform/executables"

import { readTags, releaseTag } from "~/src/lib/release"

export const chooseReleaseTag = (root = process.cwd()): void => {
  const [commit = ""] = scriptArguments()

  if (commit.length === 0) {
    throw new Error("Usage: bun src/platform/ci/choose-release-tag.ts <commit to deploy>")
  }

  const tags = readTags(root)

  process.stdout.write(`tag=${releaseTag({ commit, deployedAt: new Date(), tags })}\n`)
}

await runProgram({ main: chooseReleaseTag, meta: import.meta })
