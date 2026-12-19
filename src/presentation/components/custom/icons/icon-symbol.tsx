import type { ComponentProps, JSX } from "react"

interface IconSymbolProps extends ComponentProps<"svg"> {
  readonly symbolId: string
}

export const IconSymbol = ({ children, symbolId, ...props }: IconSymbolProps): JSX.Element => (
  <svg aria-hidden {...props}>
    <symbol id={symbolId} viewBox="0 0 24 24">
      {children}
    </symbol>
    <use href={`#${symbolId}`} />
  </svg>
)
