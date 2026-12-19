import type { ComponentProps, JSX } from "react"

import { CONTENT_TYPE } from "~/src/modules/_core/constants/api"

type StructuredDataProps = Omit<ComponentProps<"script">, "dangerouslySetInnerHTML" | "type"> & {
  readonly html: { readonly __html: string }
}

export const StructuredData = ({ html, ...props }: StructuredDataProps): JSX.Element => (
  <script dangerouslySetInnerHTML={html} type={CONTENT_TYPE.LD_JSON} {...props} />
)
