import { describe, expect, it } from "vite-plus/test"

import { HTTP } from "~/src/modules/_core/constants/http"
import { VIDEO } from "~/src/modules/video/video.constants"

import { cacheControlLine, fileModeText, polarWebhookUrl, renditionName, uncheckedStatements } from "~/src/lib/docs/repository-facts"

import { APP_DOMAIN } from "~/src/presentation/branding"

describe(cacheControlLine, () => {
  it("writes the policy as the header line a response carries", () => {
    expect(cacheControlLine(HTTP.CACHE_CONTROL.NO_STORE)).toBe(`Cache-Control: ${HTTP.CACHE_CONTROL.NO_STORE}`)
  })
})

describe(fileModeText, () => {
  it.each([
    { mode: 0o600, text: "0600" },
    { mode: 0o755, text: "0755" },
    { mode: 0o7, text: "0007" },
  ])("writes the mode $text as chmod takes it, with its leading zeros", ({ mode, text }) => {
    expect(fileModeText(mode)).toBe(text)
  })
})

describe(polarWebhookUrl, () => {
  it("names the webhook endpoint of a host", () => {
    const host = APP_DOMAIN

    expect(polarWebhookUrl(host)).toBe(`https://${host}/api/auth/polar/webhooks`)
  })
})

describe(renditionName, () => {
  it("names a rendition after its height", () => {
    expect(renditionName(VIDEO.MAX_RENDITION_HEIGHT)).toBe("1440p")
  })
})

describe(uncheckedStatements, () => {
  it("lists the actions no server function checks, as the access statements write them", () => {
    expect(uncheckedStatements({ checked: ["course.read"], statements: { admin: ["access"], course: ["create", "read"] } })).toStrictEqual([
      'admin: ["access"]',
      'course: ["create"]',
    ])
  })
})
