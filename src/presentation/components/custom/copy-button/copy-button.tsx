import type { JSX } from "react"

import { AnimatePresence } from "motion/react"
import * as m from "motion/react-m"

import { PRESS, SWAP } from "~/src/integrations/motion/motion.constants"
import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { useTransientFlag } from "~/src/hooks/use-transient-flag"

import { attemptAsync } from "~/src/lib/errors/result"

import { CopyButtonLabel } from "~/src/presentation/components/custom/copy-button/copy-button-label"

const CONFIRMATION_MS = 2000

const SWAP_HIDDEN = { filter: "blur(4px)", opacity: 0 }
const SWAP_SHOWN = { filter: "blur(0px)", opacity: 1 }

interface CopyButtonProps {
  readonly copiedLabel: string
  readonly copyLabel: string
  readonly onCopy?: () => void
  readonly value: string
}

export const CopyButton = ({ copiedLabel, copyLabel, onCopy, value }: CopyButtonProps): JSX.Element => {
  const [hasCopied, showCopied, hideCopied] = useTransientFlag(CONFIRMATION_MS)

  const copy = async (): Promise<void> => {
    const written = await attemptAsync(() => navigator.clipboard.writeText(value))

    if (written.ok) {
      showCopied()
      onCopy?.()

      return
    }

    hideCopied()
  }

  return (
    <m.button
      aria-label={hasCopied ? copiedLabel : copyLabel}
      className="inline-flex h-7 shrink-0 cursor-pointer items-center justify-center rounded-md px-1.5 text-muted-foreground transition-colors duration-200 ease-exp hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      layout
      onClick={() => {
        void copy()
      }}
      transition={PRESS}
      type="button"
    >
      <AnimatePresence initial={false} mode="popLayout">
        <m.span
          animate={SWAP_SHOWN}
          className={cn("flex items-center", { "gap-1.5 text-body-sm font-medium text-ring": hasCopied })}
          exit={SWAP_HIDDEN}
          initial={SWAP_HIDDEN}
          key={hasCopied ? "copied" : "copy"}
          layout="position"
          transition={SWAP}
        >
          <CopyButtonLabel copiedLabel={copiedLabel} hasCopied={hasCopied} />
        </m.span>
      </AnimatePresence>
    </m.button>
  )
}
