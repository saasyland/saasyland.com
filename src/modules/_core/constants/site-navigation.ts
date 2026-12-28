import { ELEMENT_IDS } from "~/src/modules/_core/constants/element-ids"
import { NAVIGATION_GROUP } from "~/src/modules/_core/constants/navigation-group"
import type { SiteNavigation } from "~/src/modules/_core/types/site-navigation"

import { ROUTES } from "~/src/routes"

export const SITE_NAVIGATION: SiteNavigation["navigation"] = {
  FOOTER: [
    {
      key: NAVIGATION_GROUP.FOOTER.PRODUCT,
      links: [
        { label: "navigation.catalogue.footer.features", to: ROUTES.FEATURES },
        { label: "navigation.license.footer.tanstackStart", to: ROUTES.TANSTACK_START },
        { label: "navigation.license.footer.openSource", to: ROUTES.OPEN_SOURCE },
        { label: "navigation.content.footer.docs", to: ROUTES.DOCS.INDEX },
        { label: "navigation.content.footer.blog", to: ROUTES.BLOG.INDEX },
        { label: "navigation.content.footer.about", to: ROUTES.DOCS.PROJECT.ABOUT },
        { label: "navigation.affiliates.footer.affiliates", to: ROUTES.AFFILIATES },
        { label: "navigation.auth.footer.signIn", signedIn: { label: "navigation.auth.footer.account" }, to: ROUTES.AUTH.SIGN_IN },
      ],
      sections: [ELEMENT_IDS.MARKETING_SECTION.FOUNDATION, ELEMENT_IDS.MARKETING_SECTION.PRICING, ELEMENT_IDS.MARKETING_SECTION.FAQ],
    },
    {
      key: NAVIGATION_GROUP.FOOTER.LEGAL,
      links: [
        { label: "navigation.legal.footer.privacy", to: ROUTES.PRIVACY },
        { label: "navigation.legal.footer.terms", to: ROUTES.TERMS },
        { label: "navigation.legal.footer.refunds", to: ROUTES.REFUNDS },
        { label: "navigation.license.footer.withdrawal", to: ROUTES.WITHDRAWAL },
        { label: "navigation.legal.footer.licence", to: ROUTES.LICENCE },
      ],
    },
  ],
  HEADER: [
    { hash: ELEMENT_IDS.MARKETING_SECTION.FEATURES, label: "navigation.catalogue.header.features", to: ROUTES.HOME },
    { hash: ELEMENT_IDS.MARKETING_SECTION.PRICING, label: "navigation.core.header.pricing", to: ROUTES.HOME },
    { label: "navigation.content.header.docs", to: ROUTES.DOCS.INDEX },
    { label: "navigation.content.header.blog", to: ROUTES.BLOG.INDEX },
    { label: "navigation.courses.header.courses", to: ROUTES.COURSES.INDEX },
    { label: "navigation.auth.header.signIn", signedIn: { label: "navigation.auth.header.account" }, to: ROUTES.AUTH.SIGN_IN },
  ],
}
