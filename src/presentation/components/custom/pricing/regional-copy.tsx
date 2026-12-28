import type { JSX, PropsWithChildren } from "react"

import { RegionalText } from "~/src/presentation/components/custom/pricing/regional-text"

export const RegionalCopy = ({ children }: PropsWithChildren): JSX.Element => (
  <>{[children].flat().map((chunk) => (typeof chunk === "string" ? <RegionalText key={chunk} text={chunk} /> : chunk))}</>
)
