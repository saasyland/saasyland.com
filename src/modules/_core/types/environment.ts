import type { ENVIRONMENT } from "~/src/modules/_core/constants/environment"

export interface Environment {
  name: (typeof ENVIRONMENT.NAME)[keyof typeof ENVIRONMENT.NAME]
}
