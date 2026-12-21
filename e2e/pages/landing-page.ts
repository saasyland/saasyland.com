import type { Locator } from "@playwright/test"

import { waitForHydration } from "~/e2e/fixtures/hydration"
import { BasePage } from "~/e2e/pages/base-page"

export class LandingPage extends BasePage {
  public async goto(localePrefix = ""): Promise<void> {
    await this.open(localePrefix.length > 0 ? localePrefix : "/")
    await waitForHydration(this.page.getByRole("main"))
  }

  public heroHeading(): Locator {
    return this.page.getByRole("heading", { level: 1 })
  }

  public heroGetStartedLink(): Locator {
    return this.page.locator("#floor").getByRole("link", { name: /start building/iu })
  }

  public navigationGetStartedLink(): Locator {
    return this.page.getByRole("banner").getByRole("link", { name: /start building/iu })
  }

  public navigation(): Locator {
    return this.page.getByRole("banner")
  }

  public courseShowcase(): Locator {
    return this.page
      .locator("#toolkit article")
      .filter({ has: this.page.getByRole("heading", { level: 3, name: "Watch it get built, end to end." }) })
  }
}
