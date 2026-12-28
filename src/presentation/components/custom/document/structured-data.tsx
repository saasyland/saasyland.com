import type { ComponentProps, JSX } from "react"

import { HTTP } from "~/src/modules/_core/constants/http"
import type { Seo } from "~/src/modules/_core/types/seo"

import { toScriptJson } from "~/src/lib/encoding/script-json"

interface StructuredDataProps extends Omit<ComponentProps<"script">, "children" | "dangerouslySetInnerHTML" | "type"> {
  readonly data: Seo["structuredData"]
}

export const StructuredData = ({ data, ...props }: StructuredDataProps): JSX.Element => (
  <script dangerouslySetInnerHTML={{ __html: toScriptJson(data) }} type={HTTP.CONTENT_TYPE.LD_JSON} {...props} />
)
