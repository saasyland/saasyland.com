import { vi } from "vite-plus/test"

const SystemDateTimeFormat = Intl.DateTimeFormat

export const reportBrowserTimezone = (timeZone: string): void => {
  vi.spyOn(Intl, "DateTimeFormat").mockImplementation(
    class extends SystemDateTimeFormat {
      public constructor(locales?: Intl.LocalesArgument, options?: Intl.DateTimeFormatOptions) {
        super(locales, { ...options, timeZone: options?.timeZone ?? timeZone })
      }
    },
  )
}
