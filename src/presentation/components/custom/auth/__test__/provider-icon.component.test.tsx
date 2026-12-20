import { render } from "@testing-library/react"
import { describe, expect, it } from "vite-plus/test"

import { markupOf } from "~/src/platform/testing/lib/skeleton"

import { AUTH_PROVIDER } from "~/src/integrations/better-auth/auth.constants"

import { ProviderIcon } from "~/src/presentation/components/custom/auth/provider-icon"
import { Github } from "~/src/presentation/components/custom/icons/github"
import { Google } from "~/src/presentation/components/custom/icons/google"

describe("the icon of a sign-in provider", () => {
  it.each([
    { Mark: Github, provider: AUTH_PROVIDER.GITHUB },
    { Mark: Google, provider: AUTH_PROVIDER.GOOGLE },
  ])("draws the mark of $provider with the props it is given", ({ Mark, provider }) => {
    const { container } = render(<ProviderIcon className="size-4" provider={provider} />)

    expect(container.innerHTML).toBe(markupOf(<Mark className="size-4" />))
  })
})
