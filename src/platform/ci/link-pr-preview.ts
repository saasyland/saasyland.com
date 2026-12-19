import { execFileSync } from "node:child_process"
import process from "node:process"
import * as zod from "zod"

import { SYSTEM_EXECUTABLE, runProgram, scriptArguments, systemExecutable } from "~/src/platform/executables"

import { HTTP_METHOD, PREVIEW_ALIAS_HOST_PATTERN } from "~/src/modules/_core/constants/api"

export const PREVIEW_LINK_START = "<!-- saasyland:preview -->"
export const PREVIEW_LINK_END = "<!-- /saasyland:preview -->"

const PREVIEW_LINK = new RegExp(String.raw`${PREVIEW_LINK_START}[\s\S]*?${PREVIEW_LINK_END}`, "u")

const HOST_WILDCARD = "*"

const argumentsSchema = zod.tuple([zod.string().regex(/^[1-9]\d*$/u)])
const environmentSchema = zod.object({ GITHUB_REPOSITORY: zod.string().min(1) })
const pullRequestSchema = zod.object({ body: zod.string() })

const gh = ({ args, input = "" }: { readonly args: readonly string[]; readonly input?: string }): string =>
  execFileSync(systemExecutable({ name: SYSTEM_EXECUTABLE.GH }), args, { encoding: "utf8", input }).trim()

export const previewAliasUrl = (pullRequest: string): string => `https://${PREVIEW_ALIAS_HOST_PATTERN.replace(HOST_WILDCARD, pullRequest)}`

export const previewLink = (url: string): string => [PREVIEW_LINK_START, `**Preview:** ${url}`, PREVIEW_LINK_END].join("\n")

export const withPreviewLink = ({ body, url }: { readonly body: string; readonly url: string }): string => {
  const link = previewLink(url)

  if (PREVIEW_LINK.test(body)) {
    return body.replace(PREVIEW_LINK, () => link)
  }

  return [link, body.trim()].filter(Boolean).join("\n\n")
}

export const linkPrPreview = (): void => {
  const [pullRequest] = argumentsSchema.parse(scriptArguments())
  const url = previewAliasUrl(pullRequest)
  const { GITHUB_REPOSITORY } = environmentSchema.parse(process.env)
  const { body } = pullRequestSchema.parse(
    JSON.parse(gh({ args: ["pr", "view", pullRequest, "--repo", GITHUB_REPOSITORY, "--json", "body"] })),
  )
  const linked = withPreviewLink({ body, url })

  if (linked !== body) {
    gh({
      args: ["api", "--method", HTTP_METHOD.PATCH, `repos/${GITHUB_REPOSITORY}/pulls/${pullRequest}`, "--input", "-", "--silent"],
      input: JSON.stringify({ body: linked }),
    })
  }

  process.stdout.write(`#${pullRequest} links its preview at the top of its description: ${url}\n`)
}

await runProgram({ main: linkPrPreview, meta: import.meta })
