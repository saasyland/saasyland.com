import type { HTTP } from "~/src/modules/_core/constants/http"

export interface Http {
  cookie: { readonly name: string; readonly value: string }
  cookieToWrite: Http["cookie"] & {
    readonly options?: {
      readonly httpOnly?: boolean
      readonly maxAge?: number
      readonly path?: string
      readonly sameSite?: (typeof HTTP.SAME_SITE)[keyof typeof HTTP.SAME_SITE]
      readonly secure?: boolean
    }
  }
}
