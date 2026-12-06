import type { JSX } from "react"

import { Accordion, Accordions } from "@fumadocs/base-ui/components/accordion"
import { useLocale } from "use-intl/react"

import { LICENSE_TIERS } from "~/src/modules/license/license.constants"

import { formatPostRichText, formatPostText } from "~/src/lib/post-text"

import { TierPrice } from "~/src/presentation/components/custom/tier-price"

const ANSWER_TAGS = Object.fromEntries(LICENSE_TIERS.map((tier) => [`${tier}Price`, () => <TierPrice tier={tier} />]))

type FaqEntries = readonly { readonly answer: string; readonly question: string }[] | undefined

export const PostFaq = ({ entries }: Readonly<{ entries: FaqEntries }>): JSX.Element => {
  const locale = useLocale()

  return (
    <Accordions>
      {(entries ?? []).map(({ answer, question }) => (
        <Accordion key={question} title={formatPostText({ locale, text: question })}>
          <p>{formatPostRichText({ locale, tags: ANSWER_TAGS, text: answer })}</p>
        </Accordion>
      ))}
    </Accordions>
  )
}
