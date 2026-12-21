import { describe, expect, it } from "vite-plus/test"

import { LINT_CRITERION } from "~/src/platform/lint/exceptions"
import { LINT_SCOPE } from "~/src/platform/lint/scopes"

import { CACHE_CONTROL, DEPLOYED_HOSTS, ENVIRONMENT } from "~/src/modules/_core/constants/api"
import { MAX_RENDITION_HEIGHT } from "~/src/modules/video/video.encoding"

import { cacheControlLine, lintExceptionCount, polarWebhookUrl, renditionName, uncheckedStatements } from "~/src/lib/repository-facts"

describe("cacheControlLine", () => {
  it("writes the policy as the header line a response carries", () => {
    expect(cacheControlLine(CACHE_CONTROL.NO_STORE)).toBe(`Cache-Control: ${CACHE_CONTROL.NO_STORE}`)
  })
})

describe("lintExceptionCount", () => {
  it("counts only the exceptions made for one of the criteria", () => {
    const exception = { reason: "modern-syntax", rule: "oxc/no-async-await", scope: LINT_SCOPE.ALL }

    expect(
      lintExceptionCount({
        criteria: [LINT_CRITERION.NOT_IN_TOOLCHAIN],
        exceptions: [
          { ...exception, criterion: LINT_CRITERION.NOT_IN_TOOLCHAIN },
          { ...exception, criterion: LINT_CRITERION.PENDING },
        ],
      }),
    ).toBe(1)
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
