import type { JSX, PropsWithChildren, ReactNode } from "react"

import { MotionProvider } from "~/src/providers/motion-provider"

interface CommandCardProps extends PropsWithChildren {
  readonly command: string
  readonly label: string
  readonly note: ReactNode
}

export const CommandCard = ({ children, command, label, note }: CommandCardProps): JSX.Element => (
  <div className="mt-14 max-w-2xl overflow-hidden rounded-lg border border-border bg-card">
    <p className="border-b border-border px-4 py-2.5 text-label text-muted-foreground uppercase">{label}</p>
    <div className="flex items-center justify-between gap-4 py-2 pr-2 pl-4">
      <code className="min-w-0 overflow-x-auto font-mono text-spec leading-7 whitespace-nowrap text-foreground select-all">
        <span aria-hidden className="mr-2 text-muted-foreground/50 select-none">
          $
        </span>
        {command}
      </code>
      <MotionProvider>{children}</MotionProvider>
    </div>
    <p className="border-t border-border px-4 py-2.5 text-spec text-pretty text-muted-foreground">{note}</p>
  </div>
)
