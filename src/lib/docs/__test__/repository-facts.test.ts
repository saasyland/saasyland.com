import { describe, expect, it } from "vite-plus/test"

import { CACHE_CONTROL, DEPLOYED_HOSTS, ENVIRONMENT } from "~/src/modules/_core/constants/api"
import { MAX_RENDITION_HEIGHT } from "~/src/modules/video/video.constants"

import { cacheControlLine, polarWebhookUrl, renditionName, uncheckedStatements } from "~/src/lib/docs/repository-facts"

describe("cacheControlLine", () => {
  it("writes the policy as the header line a response carries", () => {
    expect(cacheControlLine(CACHE_CONTROL.NO_STORE)).toBe(`Cache-Control: ${CACHE_CONTROL.NO_STORE}`)
  })
})

describe("polarWebhookUrl", () => {
  it("names the webhook endpoint of a host", () => {
    const host = DEPLOYED_HOSTS[ENVIRONMENT.PRODUCTION]

    expect(polarWebhookUrl(host)).toBe(`https://${host}/api/auth/polar/webhooks`)
  })
})

describe("renditionName", () => {
  it("names a rendition after its height", () => {
    expect(renditionName(MAX_RENDITION_HEIGHT)).toBe("1440p")
  })
})

describe("uncheckedStatements", () => {
  it("lists the actions no server function checks, as the access statements write them", () => {
    expect(uncheckedStatements({ checked: ["course.read"], statements: { admin: ["access"], course: ["create", "read"] } })).toStrictEqual([
      'admin: ["access"]',
      'course: ["create"]',
    ])
  })
})
