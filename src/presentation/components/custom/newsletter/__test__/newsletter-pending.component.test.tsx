import { describe, expect, it } from "vite-plus/test"

import { NewsletterPending } from "~/src/presentation/components/custom/newsletter/newsletter-pending"
import {
  expectMarketingSkeleton,
  renderMarketingPending,
  stubMarketingObservers,
} from "~/src/presentation/components/custom/page/__test__/fixtures/marketing-pending"

import { ROUTES } from "~/src/routes"

stubMarketingObservers()

describe("newsletter skeletons", () => {
  it("renders only the layout chrome at /newsletter, which has no page skeleton", () => {
    const { container } = renderMarketingPending(ROUTES.NEWSLETTER.BASE)

    expect(container.querySelector('[aria-busy="true"]')).toBeNull()
  })

  it.each([`/de-DE${ROUTES.NEWSLETTER.CONFIRM}`, ROUTES.NEWSLETTER.UNSUBSCRIBE])("renders the newsletter skeleton at %s", (path) => {
    expectMarketingSkeleton({ Page: NewsletterPending, path })
  })
})
