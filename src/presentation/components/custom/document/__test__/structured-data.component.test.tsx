import { render } from "@testing-library/react"
import { describe, expect, it } from "vite-plus/test"

import { HTTP } from "~/src/modules/_core/constants/http"
import type { Seo } from "~/src/modules/_core/types/seo"

import { present } from "~/src/lib/testing/lib/present"

import { StructuredData } from "~/src/presentation/components/custom/document/structured-data"

const renderScript = (data: Seo["structuredData"]) => {
  const { container } = render(<StructuredData data={data} data-slot="offers" />)

  const script = present(container.querySelector("script"))

  return script
}

describe(StructuredData, () => {
  it("renders the JSON-LD in a script of its own type, with the attributes it is given", () => {
    const script = renderScript({ "@type": "WebSite", name: "SaaSy Land" })

    expect(script).toHaveAttribute("type", HTTP.CONTENT_TYPE.LD_JSON)
    expect(script).toHaveAttribute("data-slot", "offers")
    expect(JSON.parse(script.textContent)).toStrictEqual({ "@type": "WebSite", name: "SaaSy Land" })
  })

  it.each(["</script><script>alert(1)</script>", "<!-- a comment -->", "a\u2028line\u2029break", "Q&A"])(
    "escapes %j so the value cannot end the script element or break the line it is on, and parses back unchanged",
    (headline) => {
      const script = renderScript({ "@type": "BlogPosting", headline })

      expect(script.innerHTML).not.toMatch(/[<>&\u2028\u2029]/u)
      expect(JSON.parse(script.textContent)).toStrictEqual({ "@type": "BlogPosting", headline })
    },
  )
})
