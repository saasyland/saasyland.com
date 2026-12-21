import { noop } from "@tanstack/react-query"
import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vite-plus/test"

import { OptionField } from "~/src/presentation/components/custom/admin/option-field"

const OPTIONS = ["draft", "published"] as const
const LABEL = "Status"
const HINT = "Archive the product to hide it."

const select = (): HTMLElement => screen.getByRole("button", { name: new RegExp(LABEL, "u") })

describe("option field", () => {
  it("describes the select with its hint", () => {
    render(
      <OptionField hint={HINT} label={LABEL} onChange={noop} options={OPTIONS} value="draft">
        {(option) => option}
      </OptionField>,
    )

    expect(select()).toHaveAccessibleDescription(HINT)
  })

  it("refers to no description when it has no hint", () => {
    render(
      <OptionField label={LABEL} onChange={noop} options={OPTIONS} value="draft">
        {(option) => option}
      </OptionField>,
    )

    expect(select()).not.toHaveAttribute("aria-describedby")
  })
})
