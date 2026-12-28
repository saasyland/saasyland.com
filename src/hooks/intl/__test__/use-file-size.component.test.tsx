import type { ReactNode } from "react"

import { renderHook } from "@testing-library/react"
import { IntlProvider } from "use-intl/react"
import { describe, expect, it } from "vite-plus/test"

import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { FILE_SIZE } from "~/src/modules/_core/constants/file-size"

import { useFileSize } from "~/src/hooks/intl/use-file-size"

const wrapper = ({ children }: { children: ReactNode }) => (
  <IntlProvider locale={I18N.SUPPORTED_LOCALE.EN_US} messages={getTestMessages(I18N.SUPPORTED_LOCALE.EN_US)}>
    {children}
  </IntlProvider>
)

describe(useFileSize, () => {
  it.each([
    [FILE_SIZE.BYTES_PER_KILOBYTE * 12, "12 kB"],
    [FILE_SIZE.BYTES_PER_MEGABYTE * 2.5, "2.5 MB"],
    [FILE_SIZE.BYTES_PER_GIGABYTE * 3.25, "3.3 GB"],
  ])("writes %d bytes as %s", (bytes, size) => {
    const { result } = renderHook(() => useFileSize(), { wrapper })

    expect(result.current(bytes)).toBe(size)
  })
})
