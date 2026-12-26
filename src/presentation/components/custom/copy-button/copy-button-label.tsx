import type { JSX } from "react"

import { Copy } from "lucide-react"

import { DrawnCheck } from "~/src/presentation/components/custom/icons/drawn-check"

const COPY_STROKE = 1.75

interface CopyButtonLabelProps {
  readonly copiedLabel: string
  readonly hasCopied: boolean
}

export const CopyButtonLabel = ({ copiedLabel, hasCopied }: CopyButtonLabelProps): JSX.Element => {
  if (hasCopied) {
    return (
      <>
        <DrawnCheck />
        {copiedLabel}
      </>
    )
  }

  return <Copy aria-hidden className="size-3.5" strokeWidth={COPY_STROKE} />
}
