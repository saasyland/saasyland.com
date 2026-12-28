import { screen, waitFor, within } from "@testing-library/react"
import { toast } from "sonner"
import type { loadBlogIndex } from "virtual:content-indexes"
import { describe, expect, it, onTestFinished, vi } from "vite-plus/test"

import { indexedPost } from "~/src/routes/__test__/data/blog-notes"
import { renderBlog } from "~/src/routes/__test__/fixtures/blog"

import { controlTimers, passTime } from "~/src/lib/testing/lib/clock"
import { present } from "~/src/lib/testing/lib/present"

import messages from "~/messages/en-US/pages.blog.json"
import { APP_URL } from "~/src/presentation/branding"

vi.mock(import("virtual:content-indexes"), () => ({ loadBlogIndex: vi.fn<typeof loadBlogIndex>() }))

const { share } = messages.post

const { targets } = share

const POST = indexedPost({ path: "post.mdx", slug: "guide", title: "React & SaaS / launch" })

const POST_URL = `${APP_URL}${POST.url}`

const openPost = () => renderBlog({ path: POST.url, posts: [POST] })

const firstButton = (name: string): HTMLElement => {
  const [button] = screen.getAllByRole("button", { name })

  return present(button)
}

const shareLists = () => screen.getAllByRole("list", { name: share.label }).map((list) => within(list))

describe("sharing a blog post", () => {
  it.each([
    { name: targets.x, params: { text: POST.title, url: POST_URL } },
    { name: targets.linkedin, params: { url: POST_URL } },
    { name: targets.bluesky, params: { text: `${POST.title} ${POST_URL}` } },
    { name: targets.hackerNews, params: { t: POST.title, u: POST_URL } },
    { name: targets.reddit, params: { title: POST.title, url: POST_URL } },
  ])("offers '$name' with the canonical URL from the header and the end of the article", async ({ name, params }) => {
    await openPost()
    const links = shareLists().map((list) => list.getByRole<HTMLAnchorElement>("link", { name }))

    expect(links).toHaveLength(2)

    for (const link of links) {
      expect(Object.fromEntries(new URL(link.href).searchParams)).toMatchObject(params)
      expect(link).toHaveAttribute("rel", "noopener noreferrer")
      expect(link).toHaveAttribute("target", "_blank")
    }
  })

  it("offers an email with the title and the canonical URL from the header and the end of the article", async () => {
    await openPost()
    const links = shareLists().map((list) => list.getByRole("link", { name: targets.email }))

    expect(links).toHaveLength(2)

    for (const link of links) {
      expect(link).toHaveAttribute("href", `mailto:?subject=${encodeURIComponent(POST.title)}&body=${encodeURIComponent(POST_URL)}`)
      expect(link).not.toHaveAttribute("target")
    }
  })

  it("copies the canonical URL and confirms it beside the button and in an announced notification", async () => {
    const success = vi.spyOn(toast, "success")
    const { user } = await openPost()
    const copy = firstButton(share.copy)

    await user.click(copy)

    await expect(navigator.clipboard.readText()).resolves.toBe(POST_URL)
    expect(success).toHaveBeenCalledExactlyOnceWith(share.copied)
    expect(copy).toHaveClass("text-ring")
  })

  it("puts the copy confirmation away after a moment", async () => {
    const user = controlTimers()
    await openPost()
    const copy = firstButton(share.copy)

    await user.click(copy)
    await waitFor(() => {
      expect(copy).toHaveClass("text-ring")
    })
    await passTime(2000)

    expect(copy).not.toHaveClass("text-ring")
  })

  it("says so when the browser refuses to copy", async () => {
    const failure = vi.spyOn(toast, "error")
    const { user } = await openPost()
    vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(new Error("Clipboard denied"))

    await user.click(firstButton(share.copy))

    await waitFor(() => {
      expect(failure).toHaveBeenCalledExactlyOnceWith(share.copyFailed)
    })
  })

  it("keeps the native share button's place but hides it where the browser cannot share", async () => {
    await openPost()
    const buttons = screen.getAllByRole("button", { name: share.native })

    expect(buttons.map((button) => button.closest("li"))).toStrictEqual([...document.querySelectorAll("li.invisible")])
    expect(buttons).toHaveLength(2)
  })

  it.each([
    {
      answer: () => Promise.reject(new DOMException("Share cancelled", "AbortError")),
      copies: 0,
      outcome: "does nothing when the reader cancels",
    },
    {
      answer: () => Promise.reject(new DOMException("Share failed", "DataError")),
      copies: 1,
      outcome: "copies the link when sharing fails",
    },
    { answer: () => Promise.resolve(), copies: 0, outcome: "hands the post to the share sheet" },
  ])("opens the system share sheet where the browser has one and $outcome", async ({ answer, copies }) => {
    const openSheet = vi.fn<() => Promise<void>>(answer)
    Object.defineProperty(navigator, "share", { configurable: true, value: openSheet })
    onTestFinished(() => {
      Reflect.deleteProperty(navigator, "share")
    })
    const success = vi.spyOn(toast, "success")
    const { user } = await openPost()

    await user.click(firstButton(share.native))

    expect(document.querySelector("li.invisible")).toBeNull()
    expect(openSheet).toHaveBeenCalledExactlyOnceWith({ title: POST.title, url: POST_URL })

    await waitFor(() => {
      expect(success).toHaveBeenCalledTimes(copies)
    })
  })
})
