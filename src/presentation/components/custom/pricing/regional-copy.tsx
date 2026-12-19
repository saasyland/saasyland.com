import { Children, type JSX, type PropsWithChildren } from "react"

import { RegionalText } from "~/src/presentation/components/custom/pricing/regional-text"

export const RegionalCopy = ({ children }: PropsWithChildren): JSX.Element => (
  <>{Children.map(children, (chunk) => (typeof chunk === "string" ? <RegionalText text={chunk} /> : chunk))}</>
)
