import type { JSX, PropsWithChildren } from "react"

import { Check } from "lucide-react"

export const CoursePanelItem = ({ children }: PropsWithChildren): JSX.Element => (
  <li className="flex items-start gap-3 border-b border-border py-2.5 text-body-sm text-foreground last:border-b-0">
    <span aria-hidden className="flex h-lh items-center">
      <Check className="size-3.5 text-ring" strokeWidth={2.5} />
    </span>
    {children}
  </li>
)
