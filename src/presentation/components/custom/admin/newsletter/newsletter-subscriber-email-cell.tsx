import type { JSX } from "react"

import type { NewsletterSubscriber } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.types"

export const NewsletterSubscriberEmailCell = ({ email }: Readonly<Pick<NewsletterSubscriber["listRow"], "email">>): JSX.Element => (
  <span className="block truncate font-medium text-foreground" title={email}>
    {email}
  </span>
)
