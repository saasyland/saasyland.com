import type { TIMEZONES } from "~/src/modules/_core/constants/timezone"

export interface Timezone {
  code: (typeof TIMEZONES)[number]["iana"]
}
