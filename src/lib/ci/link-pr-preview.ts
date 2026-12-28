import { execFileSync } from "node:child_process"
import process from "node:process"

import { CI } from "~/src/modules/_core/constants/ci"
import { ENVIRONMENT } from "~/src/modules/_core/constants/environment"
import { HTTP } from "~/src/modules/_core/constants/http"
import { PROGRAMS } from "~/src/modules/_core/constants/programs"
import { TEMPLATE_SECTIONS } from "~/src/modules/_core/constants/template-sections"
import { ciZodSchemas } from "~/src/modules/_core/zod/ci"

import { runProgram, scriptArguments, systemExecutable } from "~/src/lib/programs/executables"

const PREVIEW_LINK = new RegExp(String.raw`${CI.PREVIEW_LINK.START}[\s\S]*?${CI.PREVIEW_LINK.END}`, "u")

const PREVIEW_HEADING = new RegExp(String.raw`^## ${TEMPLATE_SECTIONS.SECTION.PREVIEW}[ \t]*$`, "mu")

const HOST_WILDCARD = "*"

const gh = ({ args, input }: { readonly args: readonly string[]; readonly input?: string }): string =>
  execFileSync(systemExecutable({ name: PROGRAMS.SYSTEM.GH }), args, { encoding: "utf8", input }).trim()

export const previewAliasUrl = (pullRequest: string): string =>
  `https://${ENVIRONMENT.PREVIEW.ALIAS_HOST_PATTERN.replace(HOST_WILDCARD, pullRequest)}`

export const previewBlock = (preview: string): string => [CI.PREVIEW_LINK.START, preview, CI.PREVIEW_LINK.END].join("\n")

export const withPreview = ({ body, preview }: { readonly body: string; readonly preview: string }): string => {
  const block = previewBlock(preview)

  if (PREVIEW_LINK.test(body)) {
    return body.replace(PREVIEW_LINK, () => block)
  }

  if (PREVIEW_HEADING.test(body)) {
    return body.replace(PREVIEW_HEADING, (heading) => `${heading}\n\n${block}`)
  }

  return [body.trim(), `## ${TEMPLATE_SECTIONS.SECTION.PREVIEW}`, block].filter(Boolean).join("\n\n")
}

export const linkPrPreview = (): void => {
  const [pullRequest] = ciZodSchemas.pullRequestArguments.parse(scriptArguments())
  const { GITHUB_REPOSITORY, PREVIEWS_CONFIGURED } = ciZodSchemas.linkPrPreviewEnvironment.parse(process.env)
  const preview = PREVIEWS_CONFIGURED ? previewAliasUrl(pullRequest) : CI.PREVIEW_LINK.NOT_CONFIGURED
  const { body } = ciZodSchemas.linkPrPreviewPullRequest.parse(
    JSON.parse(gh({ args: ["pr", "view", pullRequest, "--repo", GITHUB_REPOSITORY, "--json", "body"] })),
  )
  const linked = withPreview({ body, preview })

  if (linked !== body) {
    gh({
      args: ["api", "--method", HTTP.METHOD.PATCH, `repos/${GITHUB_REPOSITORY}/pulls/${pullRequest}`, "--input", "-", "--silent"],
      input: JSON.stringify({ body: linked }),
    })
  }

  process.stdout.write(`The section "${TEMPLATE_SECTIONS.SECTION.PREVIEW}" of #${pullRequest} says: ${preview}\n`)
}

runProgram({ main: linkPrPreview, meta: import.meta })
