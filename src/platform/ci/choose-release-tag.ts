import process from "node:process"

import { scriptArguments } from "~/src/platform/executables"

import { readTags, releaseTag } from "~/src/lib/release"

const [commit] = scriptArguments()

if (commit === undefined) {
  throw new Error("Usage: bun src/platform/ci/choose-release-tag.ts <commit to deploy>")
}

const tags = readTags(process.cwd())

process.stdout.write(`tag=${releaseTag({ commit, deployedAt: new Date(), tags })}\n`)
