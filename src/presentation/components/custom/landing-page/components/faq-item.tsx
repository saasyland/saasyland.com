import type { ComponentProps, JSX, ReactNode } from "react"

import { AccordionContent, AccordionItem, AccordionTrigger } from "~/src/presentation/components/shadcn/accordion"

import { FaqItemIcon } from "~/src/presentation/components/custom/landing-page/components/faq-item-icon"

interface FaqItemProps extends Omit<ComponentProps<typeof AccordionItem>, "children"> {
  readonly answer: ReactNode
  readonly question: ReactNode
}

export const FaqItem = ({ answer, question, ...props }: FaqItemProps): JSX.Element => (
  <AccordionItem {...props}>
    <AccordionTrigger className="gap-8 rounded-none py-5 text-body-sm font-medium text-foreground transition-colors duration-200 ease-exp hover:text-muted-foreground hover:no-underline **:data-[slot=accordion-trigger-icon]:hidden">
      <span className="min-w-0 text-pretty">{question}</span>
      <FaqItemIcon />
    </AccordionTrigger>
    <AccordionContent className="max-w-[68ch] pr-8 pb-6 text-body text-pretty text-muted-foreground">{answer}</AccordionContent>
  </AccordionItem>
)
