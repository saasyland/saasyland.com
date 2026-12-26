import { readFileSync } from "node:fs"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { isRequestHost } from "~/src/integrations/cloudflare-workers/workers.hosts"

import { ENVIRONMENT, HTTP_METHOD } from "~/src/modules/_core/constants/api"
import { PREVIEW_PENDING } from "~/src/modules/_core/constants/template-sections"

import {
  PREVIEWS_NOT_CONFIGURED,
  PREVIEW_LINK_END,
  PREVIEW_LINK_START,
  linkPrPreview,
  previewAliasUrl,
  previewBlock,
  withPreview,
} from "~/src/lib/ci/link-pr-preview"
import { SYSTEM_EXECUTABLE, systemExecutable } from "~/src/lib/programs/executables"
import { captureProgramOutput, withScriptArguments } from "~/src/lib/testing/lib/program-output"
import { type ScriptedExecutable, createScriptedExecutable } from "~/src/lib/testing/lib/scripted-executable"

vi.mock(import("~/src/lib/programs/executables"), async (importOriginal) => {
  const actual = await importOriginal()

  return { ...actual, systemExecutable: vi.fn<typeof actual.systemExecutable>(actual.systemExecutable) }
})

const URL = "https://pr-577-saasyland-preview.example.workers.dev"
const OTHER_URL = "https://pr-578-saasyland-preview.example.workers.dev"
const PULL_REQUEST_TEMPLATE = ".github/pull_request_template.md"
const BODY = "## Summary\n\n- Gives each pull request a preview URL."

describe("previewAliasUrl", () => {
  it("names the alias that cf workers versions create gives the pull request, on a host the preview build trusts", () => {
    const { host, protocol } = new globalThis.URL(previewAliasUrl("577"))

    expect(protocol).toBe("https:")
    expect(host.startsWith("pr-577-")).toBe(true)
    expect(isRequestHost({ host, mode: ENVIRONMENT.PREVIEW })).toBe(true)
  })
})

describe("previewBlock", () => {
  it("writes the preview between the markers that find it again", () => {
    expect(previewBlock(URL)).toBe(`${PREVIEW_LINK_START}\n${URL}\n${PREVIEW_LINK_END}`)
  })
})

describe("withPreview", () => {
  it("replaces the text that waits for the link in the pull request template", () => {
    const template = readFileSync(PULL_REQUEST_TEMPLATE, "utf8")
    const described = withPreview({ body: template, preview: URL })

    expect(template).toContain(PREVIEW_PENDING)
    expect(described).not.toContain(PREVIEW_PENDING)
    expect(described).toContain(`${previewBlock(URL)}\n\n## Changes`)
  })

  it("puts the link under the heading of a section that has no markers", () => {
    expect(withPreview({ body: `## Preview\r\n\r\n${BODY}`, preview: URL })).toBe(`## Preview\n\n${previewBlock(URL)}\r\n\r\n${BODY}`)
  })

  it("adds the section to a description that has none, and to an empty one", () => {
    expect(withPreview({ body: `${BODY}\n`, preview: URL })).toBe(`${BODY}\n\n## Preview\n\n${previewBlock(URL)}`)
    expect(withPreview({ body: "", preview: URL })).toBe(`## Preview\n\n${previewBlock(URL)}`)
  })

  it("replaces the link it wrote before and keeps the text around it, line endings included", () => {
    const body = `Intro\r\n\r\n${PREVIEW_LINK_START}\r\n${OTHER_URL}\r\n${PREVIEW_LINK_END}\r\n\r\n${BODY}`

    expect(withPreview({ body, preview: URL })).toBe(`Intro\r\n\r\n${previewBlock(URL)}\r\n\r\n${BODY}`)
  })

  it("leaves a description that already links the preview as it is", () => {
    const linked = withPreview({ body: BODY, preview: URL })

    expect(withPreview({ body: linked, preview: URL })).toBe(linked)
  })

  it("writes a URL that holds replacement patterns as it is", () => {
    const preview = `${URL}/?q=$&`

    expect(withPreview({ body: withPreview({ body: BODY, preview: URL }), preview })).toBe(
      `${BODY}\n\n## Preview\n\n${previewBlock(preview)}`,
    )
  })
})

const REPOSITORY = "saasyland/saasyland.com"
const PULL_REQUEST = "577"

const useGh = ({ body, configured = "true" }: { readonly body: string; readonly configured?: string }): ScriptedExecutable => {
  const gh = createScriptedExecutable({
    answers: [
      { args: ["pr", "view"], stdout: `${JSON.stringify({ body })}\n` },
      { args: ["api"], readsInput: true },
    ],
    name: SYSTEM_EXECUTABLE.GH,
  })

  vi.mocked(systemExecutable).mockReturnValue(gh.path)
  vi.stubEnv("GITHUB_REPOSITORY", REPOSITORY)
  vi.stubEnv("PREVIEWS_CONFIGURED", configured)
  withScriptArguments([PULL_REQUEST])

  return gh
}

const VIEW = ["pr", "view", PULL_REQUEST, "--repo", REPOSITORY, "--json", "body"]

describe("linkPrPreview", () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it.each([
    ["the link to the preview", "true", previewAliasUrl(PULL_REQUEST)],
    ["the reason that a repository without Cloudflare credentials has none", "false", PREVIEWS_NOT_CONFIGURED],
  ])("writes %s into the pull request's description", (_text, configured, preview) => {
    const output = captureProgramOutput()
    const gh = useGh({ body: BODY, configured })

    linkPrPreview()

    expect(vi.mocked(systemExecutable)).toHaveBeenCalledWith({ name: SYSTEM_EXECUTABLE.GH })
    expect(gh.calls()).toStrictEqual([
      VIEW,
      ["api", "--method", HTTP_METHOD.PATCH, `repos/${REPOSITORY}/pulls/${PULL_REQUEST}`, "--input", "-", "--silent"],
    ])
    expect(gh.inputs()).toStrictEqual([JSON.stringify({ body: withPreview({ body: BODY, preview }) })])
    expect(output.stdout()).toBe(`The section "Preview" of #${PULL_REQUEST} says: ${preview}\n`)
  })

  it("leaves a description that already links the preview untouched", () => {
    const output = captureProgramOutput()
    const preview = previewAliasUrl(PULL_REQUEST)
    const gh = useGh({ body: withPreview({ body: BODY, preview }) })

    linkPrPreview()

    expect(gh.calls()).toStrictEqual([VIEW])
    expect(output.stdout()).toBe(`The section "Preview" of #${PULL_REQUEST} says: ${preview}\n`)
  })

  it("refuses a pull request number that is not a positive integer and a run without the repository", () => {
    withScriptArguments(["0"])

    expect(() => {
      linkPrPreview()
    }).toThrow("Invalid string")

    vi.stubEnv("GITHUB_REPOSITORY", "")
    withScriptArguments([PULL_REQUEST])

    expect(() => {
      linkPrPreview()
    }).toThrow("Too small")
  })
})
