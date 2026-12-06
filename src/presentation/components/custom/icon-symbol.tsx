import type { JSX } from "react"

import type { LucideIcon, LucideProps } from "lucide-react"

interface IconUseProps {
  readonly className?: string
  readonly id: string
}

type IconSymbolProps = IconUseProps & Omit<LucideProps, "className" | "id"> & { readonly icon: LucideIcon }

export const IconSymbol = ({ className, icon: Icon, id, ...props }: IconSymbolProps): JSX.Element => (
  <svg aria-hidden className={className}>
    <symbol id={id} viewBox="0 0 24 24">
      <Icon {...props} />
    </symbol>
    <use href={`#${id}`} />
  </svg>
)

export const IconUse = ({ className, id }: IconUseProps): JSX.Element => (
  <svg aria-hidden className={className}>
    <use href={`#${id}`} />
  </svg>
)
