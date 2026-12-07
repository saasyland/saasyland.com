import { describe, expect, it } from "vite-plus/test"

import { devWarmup, moduleUrlsOf, originOf } from "~/scripts/dev-warmup"

const CLIENT_ENTRY = "/@id/virtual:tanstack-start-dev-client-entry"
const PORT = 3000

describe("moduleUrlsOf", () => {
  it("lists the module scripts and module preloads of a page, whatever the order of their attributes", () => {
    const html = [
      `<link rel="modulepreload" href="${CLIENT_ENTRY}" fetchPriority="low"/>`,
      `<script type="module" async="" src="${CLIENT_ENTRY}"></script>`,
      `<script async src="/src/chunk.ts" type="module"></script>`,
    ].join("")

    expect(moduleUrlsOf(html)).toStrictEqual([CLIENT_ENTRY, CLIENT_ENTRY, "/src/chunk.ts"])
  })

  it("reads tags and attributes in any case, as HTML does", () => {
    expect(
      moduleUrlsOf(`<SCRIPT TYPE="MODULE" SRC="${CLIENT_ENTRY}"></SCRIPT><Link Rel="modulepreload" HREF="/src/chunk.ts"/>`),
    ).toStrictEqual([CLIENT_ENTRY, "/src/chunk.ts"])
  })

  it("leaves out stylesheets, classic scripts and inline scripts", () => {
    const html =
      '<link rel="stylesheet" href="/src/globals.css"/><script src="/theme.js"></script><script type="module">import "/x.ts"</script>'

    expect(moduleUrlsOf(html)).toStrictEqual([])
  })
})

describe("originOf", () => {
  it("puts an IPv6 address in brackets", () => {
    expect(originOf({ address: "::1", family: "IPv6", port: PORT })).toBe(`http://[::1]:${String(PORT)}`)
  })

  it("writes an IPv4 address as it is", () => {
    expect(originOf({ address: "127.0.0.1", family: "IPv4", port: PORT })).toBe(`http://127.0.0.1:${String(PORT)}`)
  })
})

describe("devWarmup", () => {
  it("runs only in the dev server", () => {
    expect(devWarmup()).toMatchObject({ apply: "serve", name: "saasyland:dev-warmup" })
  })
})
