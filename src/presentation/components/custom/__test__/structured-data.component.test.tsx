import { render } from "@testing-library/react"
import { describe, expect, it } from "vite-plus/test"

import { CONTENT_TYPE } from "~/src/modules/_core/constants/api"

import { toStructuredDataHtml } from "~/src/lib/seo"

import { StructuredData } from "~/src/presentation/components/custom/structured-data"

describe("StructuredData", () => {
  it("renders the JSON-LD in a script of its own type, with the attributes it is given", () => {
    const { container } = render(
      <StructuredData html={toStructuredDataHtml({ "@type": "WebSite", name: "SaaSy Land" })} data-slot="offers" />,
    )
    const script = container.querySelector("script")

    expect(script).toHaveAttribute("type", CONTENT_TYPE.LD_JSON)
    expect(script).toHaveAttribute("data-slot", "offers")
    expect(JSON.parse(script?.textContent ?? "")).toStrictEqual({ "@type": "WebSite", name: "SaaSy Land" })
  })
})
