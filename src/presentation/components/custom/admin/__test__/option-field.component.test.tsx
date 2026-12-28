import { noop } from "@tanstack/react-query"
import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vite-plus/test"

import type { Form } from "~/src/integrations/tanstack-form/form.types"

import { OptionField } from "~/src/presentation/components/custom/admin/option-field"

const FIELD: Form["choiceField"] = { handleBlur: noop, handleChange: noop, state: { value: "draft" } }
const OPTIONS = [
  { id: "draft", label: "Draft" },
  { id: "published", label: "Published" },
]
const LABEL = "Status"
const HINT = "Archive the product to hide it."

const select = (): HTMLElement => screen.getByRole("button", { name: new RegExp(LABEL, "u") })

describe("option field", () => {
  it("describes the select with its hint", () => {
    render(<OptionField field={FIELD} hint={HINT} label={LABEL} options={OPTIONS} />)

    expect(select()).toHaveAccessibleDescription(HINT)
  })

  it("refers to no description when it has no hint", () => {
    render(<OptionField field={FIELD} label={LABEL} options={OPTIONS} />)

    expect(select()).not.toHaveAttribute("aria-describedby")
  })
})
