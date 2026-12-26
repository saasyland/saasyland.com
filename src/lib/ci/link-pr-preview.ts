import { execFileSync } from "node:child_process"
import process from "node:process"
import * as zod from "zod"

import { HTTP_METHOD, PREVIEW_ALIAS_HOST_PATTERN } from "~/src/modules/_core/constants/api"
import { TEMPLATE_SECTION } from "~/src/modules/_core/constants/template-sections"

import { SYSTEM_EXECUTABLE, runProgram, scriptArguments, systemExecutable } from "~/src/lib/programs/executables"

import { APP_SLUG } from "~/src/presentation/branding"

export const PREVIEW_LINK_START = `<!-- ${APP_SLUG}:preview -->`
export const PREVIEW_LINK_END = `<!-- /${APP_SLUG}:preview -->`

const PREVIEW_LINK = new RegExp(String.raw`${PREVIEW_LINK_START}[\s\S]*?${PREVIEW_LINK_END}`, "u")

const PREVIEW_HEADING = new RegExp(String.raw`^## ${TEMPLATE_SECTION.PREVIEW}[ \t]*$`, "mu")

const HOST_WILDCARD = "*"

export const PREVIEWS_NOT_CONFIGURED = "Previews are not configured: this repository has no Cloudflare credentials."

const argumentsSchema = zod.tuple([zod.string().regex(/^[1-9]\d*$/u)])
const environmentSchema = zod.object({ GITHUB_REPOSITORY: zod.string().min(1), PREVIEWS_CONFIGURED: zod.stringbool() })
const pullRequestSchema = zod.object({ body: zod.string() })

const gh = ({ args, input = "" }: { readonly args: readonly string[]; readonly input?: string }): string =>
  execFileSync(systemExecutable({ name: SYSTEM_EXECUTABLE.GH }), args, { encoding: "utf8", input }).trim()

export const previewAliasUrl = (pullRequest: string): string => `https://${PREVIEW_ALIAS_HOST_PATTERN.replace(HOST_WILDCARD, pullRequest)}`

export const previewBlock = (preview: string): string => [PREVIEW_LINK_START, preview, PREVIEW_LINK_END].join("\n")

export const withPreview = ({ body, preview }: { readonly body: string; readonly preview: string }): string => {
  const block = previewBlock(preview)

  if (PREVIEW_LINK.test(body)) {
    return body.replace(PREVIEW_LINK, () => block)
  }

  if (PREVIEW_HEADING.test(body)) {
    return body.replace(PREVIEW_HEADING, (heading) => `${heading}\n\n${block}`)
  }

  return [body.trim(), `## ${TEMPLATE_SECTION.PREVIEW}`, block].filter(Boolean).join("\n\n")
}

export const linkPrPreview = (): void => {
  const [pullRequest] = argumentsSchema.parse(scriptArguments())
  const { GITHUB_REPOSITORY, PREVIEWS_CONFIGURED } = environmentSchema.parse(process.env)
  const preview = PREVIEWS_CONFIGURED ? previewAliasUrl(pullRequest) : PREVIEWS_NOT_CONFIGURED
  const { body } = pullRequestSchema.parse(
    JSON.parse(gh({ args: ["pr", "view", pullRequest, "--repo", GITHUB_REPOSITORY, "--json", "body"] })),
  )
  const linked = withPreview({ body, preview })

  if (linked !== body) {
    gh({
      args: ["api", "--method", HTTP_METHOD.PATCH, `repos/${GITHUB_REPOSITORY}/pulls/${pullRequest}`, "--input", "-", "--silent"],
      input: JSON.stringify({ body: linked }),
    })
  }

  process.stdout.write(`The section "${TEMPLATE_SECTION.PREVIEW}" of #${pullRequest} says: ${preview}\n`)
}

runProgram({ main: linkPrPreview, meta: import.meta })
