import { describe, expect, it } from "vite-plus/test"

import { isRequestHost } from "~/src/platform/hosts"

import { ENVIRONMENT } from "~/src/modules/_core/constants/api"

import { PREVIEW_LINK_END, PREVIEW_LINK_START, previewAliasUrl, previewLink, withPreviewLink } from "~/scripts/pr-preview-link"

const URL = "https://pr-577-saasyland-preview.example.workers.dev"
const OTHER_URL = "https://pr-578-saasyland-preview.example.workers.dev"
const BODY = "## Summary\n\n- Gives each pull request a preview URL."

describe("previewAliasUrl", () => {
  it("names the alias that cf workers versions create gives the pull request, on a host the preview build trusts", () => {
    const { host, protocol } = new globalThis.URL(previewAliasUrl("577"))

    expect(protocol).toBe("https:")
    expect(host.startsWith("pr-577-")).toBe(true)
    expect(isRequestHost(ENVIRONMENT.PREVIEW, host)).toBe(true)
  })
})

describe("previewLink", () => {
  it("writes the URL between the markers that find it again", () => {
    expect(previewLink(URL)).toBe(`${PREVIEW_LINK_START}\n**Preview:** ${URL}\n${PREVIEW_LINK_END}`)
  })
})

describe("withPreviewLink", () => {
  it("puts the link above a description that has none", () => {
    expect(withPreviewLink(`${BODY}\n`, URL)).toBe(`${previewLink(URL)}\n\n${BODY}`)
  })

  it("writes only the link into an empty description", () => {
    expect(withPreviewLink("", URL)).toBe(previewLink(URL))
  })

  it("replaces the link it wrote before and keeps the text around it, line endings included", () => {
    const body = `Intro\r\n\r\n${PREVIEW_LINK_START}\r\n**Preview:** ${OTHER_URL}\r\n${PREVIEW_LINK_END}\r\n\r\n${BODY}`

    expect(withPreviewLink(body, URL)).toBe(`Intro\r\n\r\n${previewLink(URL)}\r\n\r\n${BODY}`)
  })

  it("leaves a description that already links the preview as it is", () => {
    const linked = withPreviewLink(BODY, URL)

    expect(withPreviewLink(linked, URL)).toBe(linked)
  })

  it("writes a URL that holds replacement patterns as it is", () => {
    const url = `${URL}/?q=$&`

    expect(withPreviewLink(withPreviewLink(BODY, URL), url)).toBe(`${previewLink(url)}\n\n${BODY}`)
  })
})
