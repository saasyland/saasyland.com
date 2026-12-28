import type { ReactNode } from "react"

import { renderHook } from "@testing-library/react"
import { IntlProvider } from "use-intl/react"
import { describe, expect, it } from "vite-plus/test"

import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { useDiscountLabel } from "~/src/hooks/admin/use-discount-label"

const wrapper = ({ children }: { readonly children: ReactNode }) => (
  <IntlProvider locale={I18N.SUPPORTED_LOCALE.EN_US} messages={getTestMessages(I18N.SUPPORTED_LOCALE.EN_US)}>
    {children}
  </IntlProvider>
)

const discountLabel = () => renderHook(() => useDiscountLabel(), { wrapper }).result.current

describe(useDiscountLabel, () => {
  it("names a discount with its code", () => {
    expect(discountLabel()({ code: "SPRING", id: "discount-1", name: "Spring sale" })).toBe("Spring sale (SPRING)")
  })

  it("names a discount without a code by its name alone", () => {
    expect(discountLabel()({ code: null, id: "discount-1", name: "Spring sale" })).toBe("Spring sale")
  })

  it("falls back to the discount's id when it has no name", () => {
    const label = discountLabel()

    expect(label({ code: null, id: "discount-1", name: null })).toBe("discount-1")
    expect(label({ code: "SPRING", id: "discount-1", name: null })).toBe("discount-1 (SPRING)")
  })
})
