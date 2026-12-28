import type { LOG_EVENT } from "~/src/modules/_core/constants/log-event"

export interface LogEvent {
  name: { [Area in keyof typeof LOG_EVENT]: (typeof LOG_EVENT)[Area][keyof (typeof LOG_EVENT)[Area]] }[keyof typeof LOG_EVENT]
}
