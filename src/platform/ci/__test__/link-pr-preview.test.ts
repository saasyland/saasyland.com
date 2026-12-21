import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import {
  PREVIEW_LINK_END,
  PREVIEW_LINK_START,
  linkPrPreview,
  previewAliasUrl,
  previewLink,
  withPreviewLink,
} from "~/src/platform/ci/link-pr-preview"
import { SYSTEM_EXECUTABLE, systemExecutable } from "~/src/platform/executables"
import { isRequestHost } from "~/src/platform/hosts"
import { captureProgramOutput, withScriptArguments } from "~/src/platform/testing/lib/program-output"
import { type ScriptedExecutable, createScriptedExecutable } from "~/src/platform/testing/lib/scripted-executable"

import { ENVIRONMENT, HTTP_METHOD } from "~/src/modules/_core/constants/api"

vi.mock(import("~/src/platform/executables"), async (importOriginal) => {
  const actual = await importOriginal()

  return { ...actual, systemExecutable: vi.fn<typeof actual.systemExecutable>(actual.systemExecutable) }
})

const URL = "https://pr-577-saasyland-preview.example.workers.dev"
const OTHER_URL = "https://pr-578-saasyland-preview.example.workers.dev"
const BODY = "## Summary\n\n- Gives each pull request a preview URL."

describe("previewAliasUrl", () => {
  it("names the alias that cf workers versions create gives the pull request, on a host the preview build trusts", () => {
    const { host, protocol } = new globalThis.URL(previewAliasUrl("577"))

    expect(protocol).toBe("https:")
    expect(host.startsWith("pr-577-")).toBe(true)
    expect(isRequestHost({ host, mode: ENVIRONMENT.PREVIEW })).toBe(true)
  })
})

describe("previewLink", () => {
  it("writes the URL between the markers that find it again", () => {
    expect(previewLink(URL)).toBe(`${PREVIEW_LINK_START}\n**Preview:** ${URL}\n${PREVIEW_LINK_END}`)
  })
})

describe("withPreviewLink", () => {
  it("puts the link above a description that has none", () => {
    expect(withPreviewLink({ body: `${BODY}\n`, url: URL })).toBe(`${previewLink(URL)}\n\n${BODY}`)
  })

  it("writes only the link into an empty description", () => {
    expect(withPreviewLink({ body: "", url: URL })).toBe(previewLink(URL))
  })

  it("replaces the link it wrote before and keeps the text around it, line endings included", () => {
    const body = `Intro\r\n\r\n${PREVIEW_LINK_START}\r\n**Preview:** ${OTHER_URL}\r\n${PREVIEW_LINK_END}\r\n\r\n${BODY}`

    expect(withPreviewLink({ body, url: URL })).toBe(`Intro\r\n\r\n${previewLink(URL)}\r\n\r\n${BODY}`)
  })

  it("leaves a description that already links the preview as it is", () => {
    const linked = withPreviewLink({ body: BODY, url: URL })

    expect(withPreviewLink({ body: linked, url: URL })).toBe(linked)
  })

  it("writes a URL that holds replacement patterns as it is", () => {
    const url = `${URL}/?q=$&`

    expect(withPreviewLink({ body: withPreviewLink({ body: BODY, url: URL }), url })).toBe(`${previewLink(url)}\n\n${BODY}`)
  })
})

const REPOSITORY = "saasyland/saasyland.com"
const PULL_REQUEST = "577"

const useGh = (body: string): ScriptedExecutable => {
  const gh = createScriptedExecutable({
    answers: [
      { args: ["pr", "view"], stdout: `${JSON.stringify({ body })}\n` },
      { args: ["api"], readsInput: true },
    ],
    name: SYSTEM_EXECUTABLE.GH,
  })

  vi.mocked(systemExecutable).mockReturnValue(gh.path)
  vi.stubEnv("GITHUB_REPOSITORY", REPOSITORY)
  withScriptArguments([PULL_REQUEST])

  return gh
}

const VIEW = ["pr", "view", PULL_REQUEST, "--repo", REPOSITORY, "--json", "body"]

describe("linkPrPreview", () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it("writes the preview link at the top of the pull request's description", () => {
    const output = captureProgramOutput()
    const gh = useGh(BODY)
    const url = previewAliasUrl(PULL_REQUEST)

    linkPrPreview()

    expect(vi.mocked(systemExecutable)).toHaveBeenCalledWith({ name: SYSTEM_EXECUTABLE.GH })
    expect(gh.calls()).toStrictEqual([
      VIEW,
      ["api", "--method", HTTP_METHOD.PATCH, `repos/${REPOSITORY}/pulls/${PULL_REQUEST}`, "--input", "-", "--silent"],
    ])
    expect(gh.inputs()).toStrictEqual([JSON.stringify({ body: withPreviewLink({ body: BODY, url }) })])
    expect(output.stdout()).toBe(`#${PULL_REQUEST} links its preview at the top of its description: ${url}\n`)
  })

  it("leaves a description that already links the preview untouched", () => {
    const output = captureProgramOutput()
    const url = previewAliasUrl(PULL_REQUEST)
    const gh = useGh(withPreviewLink({ body: BODY, url }))

    linkPrPreview()

    expect(gh.calls()).toStrictEqual([VIEW])
    expect(output.stdout()).toBe(`#${PULL_REQUEST} links its preview at the top of its description: ${url}\n`)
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
