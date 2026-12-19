import type { ComponentProps, JSX, ReactNode } from "react"

import { AccordionContent, AccordionItem, AccordionTrigger } from "~/src/presentation/components/shadcn/accordion"

interface FaqItemProps extends Omit<ComponentProps<typeof AccordionItem>, "children"> {
  readonly answer: ReactNode
  readonly question: ReactNode
}

export const FaqItem = ({ answer, question, ...props }: FaqItemProps): JSX.Element => (
  <AccordionItem {...props}>
    <AccordionTrigger className="gap-8 rounded-none py-5 text-body-sm font-medium text-foreground transition-colors duration-200 ease-exp hover:text-muted-foreground hover:no-underline **:data-[slot=accordion-trigger-icon]:hidden">
      <span className="min-w-0 text-pretty">{question}</span>
      <span aria-hidden className="relative mt-1.5 size-3 shrink-0">
        <span className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-muted-foreground transition-colors duration-200 ease-exp group-aria-expanded/accordion-trigger:bg-foreground" />
        <span className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-muted-foreground transition-[opacity,scale] duration-300 ease-exp group-aria-expanded/accordion-trigger:scale-y-0 group-aria-expanded/accordion-trigger:opacity-0" />
      </span>
    </AccordionTrigger>
    <AccordionContent className="max-w-[68ch] pr-8 pb-6 text-body text-pretty text-muted-foreground">{answer}</AccordionContent>
  </AccordionItem>
)
