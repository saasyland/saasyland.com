import { describe, expect, it } from "vite-plus/test"

import { isShareCancelled, postShareLinks } from "~/src/lib/blog/post-share"

const POST = { title: "Forms & tables", url: "https://saasyland.com/blog/forms?page=2" } as const

const parameters = (link: string): Record<string, string> => Object.fromEntries(new URL(link).searchParams)

describe("post share links", () => {
  it("puts the encoded title and address into every network's share address", () => {
    const links = postShareLinks(POST)

    expect(parameters(links.bluesky)).toStrictEqual({ text: `${POST.title} ${POST.url}` })
    expect(parameters(links.email)).toStrictEqual({ body: POST.url, subject: POST.title })
    expect(parameters(links.hackerNews)).toStrictEqual({ t: POST.title, u: POST.url })
    expect(parameters(links.linkedin)).toStrictEqual({ url: POST.url })
    expect(parameters(links.reddit)).toStrictEqual({ title: POST.title, url: POST.url })
    expect(parameters(links.x)).toStrictEqual({ text: POST.title, url: POST.url })
  })
})

describe("a cancelled share", () => {
  it("is the browser's AbortError and no other failure", () => {
    expect(isShareCancelled(new DOMException("Share cancelled", "AbortError"))).toBe(true)
    expect(isShareCancelled(new DOMException("Not allowed", "NotAllowedError"))).toBe(false)
    expect(isShareCancelled(new Error("AbortError"))).toBe(false)
  })
})
