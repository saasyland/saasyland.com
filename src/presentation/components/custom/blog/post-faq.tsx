import { type JSX, useId } from "react"

import { ChevronRight } from "lucide-react"

import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.locale"

import { LICENSE } from "~/src/modules/license/license.constants"

import { formatPostRichText, formatPostText } from "~/src/lib/blog/post-text"

import { TierPrice } from "~/src/presentation/components/custom/pricing/tier-price"

const ANSWER_TAGS = Object.fromEntries(LICENSE.TIERS.map((tier) => [`${tier}Price`, () => <TierPrice tier={tier} />]))

interface PostFaqProps {
  readonly entries?: readonly { readonly answer: string; readonly question: string }[]
}

export const PostFaq = ({ entries }: PostFaqProps): JSX.Element => {
  const locale = getCurrentLocale()
  const group = useId()

  return (
    <div className="divide-y divide-border overflow-hidden rounded-lg border bg-card">
      {entries?.map(({ answer, question }) => (
        <details className="group" data-accordion-value={question} key={question} name={group}>
          <summary className="block cursor-pointer list-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
            <h3 className="not-prose flex items-center gap-2 px-3 py-2.5 text-start font-medium text-card-foreground">
              <ChevronRight
                aria-hidden
                className="size-4 shrink-0 text-muted-foreground transition-[rotate] duration-200 group-open:rotate-90 motion-reduce:transition-none"
              />
              {formatPostText({ locale, text: question })}
            </h3>
          </summary>
          <div className="prose-no-margin px-4 pb-2 text-body">
            <p>{formatPostRichText({ locale, tags: ANSWER_TAGS, text: answer })}</p>
          </div>
        </details>
      ))}
    </div>
  )
}
