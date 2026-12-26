import type { ComponentProps, JSX } from "react"

import { CONTENT_TYPE } from "~/src/modules/_core/constants/api"
import type { StructuredDataNode } from "~/src/modules/_core/constants/seo"

import { toScriptJson } from "~/src/lib/encoding/script-json"

interface StructuredDataProps extends Omit<ComponentProps<"script">, "children" | "dangerouslySetInnerHTML" | "type"> {
  readonly data: StructuredDataNode
}

export const StructuredData = ({ data, ...props }: StructuredDataProps): JSX.Element => (
  <script dangerouslySetInnerHTML={{ __html: toScriptJson(data) }} type={CONTENT_TYPE.LD_JSON} {...props} />
)
