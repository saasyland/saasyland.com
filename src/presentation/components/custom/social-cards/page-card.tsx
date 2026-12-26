import type { JSX } from "react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { SocialCardFrame } from "~/src/presentation/components/custom/social-cards/social-card-frame"
import { SocialCardLogo } from "~/src/presentation/components/custom/social-cards/social-card-logo"

import { APP_NAME } from "~/src/presentation/branding"

const LONG_TITLE_LENGTH = 48

interface PageCardProps {
  readonly section?: string
  readonly title: string
}

export const PageCard = ({ section = "", title }: PageCardProps): JSX.Element => (
  <SocialCardFrame>
    <div className="flex items-center gap-4">
      <SocialCardLogo className="size-10" />
      <span className="text-[2.125rem] font-semibold tracking-[-0.02em]">{APP_NAME}</span>
    </div>
    <div className="flex grow flex-col justify-center gap-6">
      {section !== "" && <span className="text-[1.625rem] font-medium tracking-[0.08em] text-ring uppercase">{section}</span>}
      <span
        className={cn("line-clamp-4 max-w-260 overflow-visible text-[4.75rem]/[1.08] font-semibold tracking-[-0.035em] text-balance", {
          "text-[3.75rem]/[1.08]": title.length > LONG_TITLE_LENGTH,
        })}
      >
        {title}
      </span>
    </div>
  </SocialCardFrame>
)
