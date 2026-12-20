import { render } from "@testing-library/react"
import { describe, expect, it } from "vite-plus/test"

import { OAUTH_PROVIDERS } from "~/src/data/auth"

import { Bluesky } from "~/src/presentation/components/custom/icons/bluesky"
import { Github } from "~/src/presentation/components/custom/icons/github"
import { Google } from "~/src/presentation/components/custom/icons/google"
import { HackerNews } from "~/src/presentation/components/custom/icons/hacker-news"
import { LinkedIn } from "~/src/presentation/components/custom/icons/linked-in"
import { ProviderIcon } from "~/src/presentation/components/custom/icons/provider-icon"
import { Reddit } from "~/src/presentation/components/custom/icons/reddit"
import { XLogo } from "~/src/presentation/components/custom/icons/x-logo"

describe("brand icons", () => {
  it("renders the GitHub and Google marks with the classes they are given", () => {
    render(
      <div>
        <Github className="github-icon" />
        <Google className="google-icon" />
      </div>,
    )

    expect(document.querySelector(".github-icon")).toHaveAttribute("aria-hidden", "true")
    expect(document.querySelector(".google-icon")).toHaveAttribute("aria-hidden", "true")
  })

  it("gives each sign-in provider its own mark", () => {
    const { container } = render(
      <div>
        {OAUTH_PROVIDERS.map(({ id }) => (
          <ProviderIcon key={id} provider={id} />
        ))}
        <Github />
        <Google />
      </div>,
    )
    const marks = [...container.querySelectorAll("svg")].map(({ innerHTML }) => innerHTML)

    expect(marks.slice(0, OAUTH_PROVIDERS.length)).toStrictEqual(marks.slice(OAUTH_PROVIDERS.length))
  })

  it.each([
    { Mark: Bluesky, name: "Bluesky" },
    { Mark: Github, name: "GitHub" },
    { Mark: HackerNews, name: "Hacker News" },
    { Mark: LinkedIn, name: "LinkedIn" },
    { Mark: Reddit, name: "Reddit" },
    { Mark: XLogo, name: "X" },
  ])("renders the $name mark hidden from assistive technology in the current colour", ({ Mark }) => {
    const { container } = render(<Mark className="share-mark" />)
    const mark = container.querySelector("svg")

    expect(mark).toHaveClass("share-mark")
    expect(mark).toHaveAttribute("aria-hidden", "true")
    expect(mark).toHaveAttribute("fill", "currentColor")
  })
})
