import { getRequest } from "@tanstack/react-start/server"
import { render, screen } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { POST_COMPONENTS } from "~/src/integrations/fumadocs/fumadocs.constants"

import { mdxComponents } from "~/src/presentation/components/custom/mdx"

beforeEach(() => {
  vi.mocked(getRequest).mockReturnValue(new Request("http://127.0.0.1:3000/pl-PL/docs"))
})

describe("MDX components", () => {
  it("renders every component a blog post may use", () => {
    expect(Object.keys(mdxComponents)).toStrictEqual(expect.arrayContaining([...POST_COMPONENTS]))
  })

  it.each([
    ["/docs/architecture", "/pl-PL/docs/architecture"],
    ["/blog/first-post#faq", "/pl-PL/blog/first-post#faq"],
    ["/#pricing", "/pl-PL#pricing"],
    ["/docs?tab=cli#install", "/pl-PL/docs?tab=cli#install"],
    ["https://example.com", "https://example.com"],
    ["#shape", "#shape"],
  ])("links %s to %s in the current locale", (href, expected) => {
    render(<mdxComponents.a href={href}>Link</mdxComponents.a>)

    expect(screen.getByRole("link", { name: "Link" })).toHaveAttribute("href", expected)
  })

  it.each([
    ["/blog/first-post", "/pl-PL/blog/first-post"],
    ["/#faq", "/pl-PL#faq"],
    ["https://example.com", "https://example.com"],
  ])("links a card to %s as %s in the current locale", (href, expected) => {
    render(<mdxComponents.Card href={href} title="Related post" />)

    expect(screen.getByRole("link", { name: /Related post/u })).toHaveAttribute("href", expected)
  })

  it("renders a card without an address as plain text", () => {
    render(<mdxComponents.Card title="Related post" />)

    expect(screen.getByRole("heading", { name: "Related post" })).toBeInTheDocument()
    expect(screen.queryByRole("link")).toBeNull()
  })

  it("renders fenced code through the code block component", () => {
    render(
      <mdxComponents.pre>
        <code>const ready = true</code>
      </mdxComponents.pre>,
    )

    expect(screen.getByText("const ready = true").closest("pre")).toBeInTheDocument()
  })

  it("keeps code blocks out of the landmarks with a scroll area that the keyboard reaches", () => {
    render(
      <>
        <mdxComponents.pre>
          <code>bun install</code>
        </mdxComponents.pre>
        <mdxComponents.pre title="vite.config.ts">
          <code>export default config</code>
        </mdxComponents.pre>
      </>,
    )

    expect(screen.queryAllByRole("region")).toStrictEqual([])
    expect(screen.getByText("bun install").closest("[tabindex='0']")).toBeInTheDocument()
    expect(screen.getByText("export default config").closest("[tabindex='0']")).toBeInTheDocument()
  })

  it("names a task list checkbox by the text of its item", () => {
    render(
      <ul>
        <mdxComponents.li className="task-list-item">
          <input disabled type="checkbox" /> Tests cover UNAUTHORIZED
        </mdxComponents.li>
      </ul>,
    )

    expect(screen.getByRole("checkbox", { name: "Tests cover UNAUTHORIZED" })).toBeDisabled()
  })

  it("renders other list items as they are", () => {
    render(
      <ul>
        <mdxComponents.li>Plain item</mdxComponents.li>
      </ul>,
    )

    expect(screen.getByText("Plain item")).toBe(screen.getByRole("listitem"))
  })

  it("keeps every hyphenated part of inline code on one line and lets it break after a slash or at a space", () => {
    render(<mdxComponents.code className="inline">.source/cn-tables.ts and bun run --frozen-lockfile</mdxComponents.code>)

    const code = screen.getByText((_, element) => element?.tagName === "CODE")

    expect(code).toHaveClass("inline")
    expect(code).toHaveTextContent(".source/cn-tables.ts and bun run --frozen-lockfile")
    expect([...code.querySelectorAll(".inline-block")].map(({ textContent }) => textContent)).toStrictEqual([
      "cn-tables.ts",
      "--frozen-lockfile",
    ])
  })

  it("leaves the highlighted lines of a code block as they are", () => {
    render(
      <mdxComponents.code>
        <span>const</span> ready
      </mdxComponents.code>,
    )

    expect(screen.getByText("const").parentElement?.querySelector(".inline-block")).toBeNull()
    expect(screen.getByText("const").parentElement).toHaveTextContent("const ready")
  })
})
