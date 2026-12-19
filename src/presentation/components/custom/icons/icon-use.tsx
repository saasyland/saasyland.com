import type { ComponentProps, JSX } from "react"

interface IconUseProps extends ComponentProps<"svg"> {
  readonly symbolId: string
}

export const IconUse = ({ symbolId, ...props }: IconUseProps): JSX.Element => (
  <svg aria-hidden {...props}>
    <use href={`#${symbolId}`} />
  </svg>
)
