import { LICENSE } from "~/src/modules/license/license.constants"
import type { License } from "~/src/modules/license/license.types"

import { FLOW_FEATURE, FLOW_STATUS } from "~/e2e/data/flows"
import type { E2e } from "~/e2e/e2e.types"

const BUY_COMPLETE = {
  spec: "checkout-funnel.spec.ts",
  title:
    "checkout funnel › a tier picked on the landing page carries through sign-up and the confirmation link to the checkout, and the paid licence becomes active",
} as const

const UNCONFIRMED_BUYER = {
  spec: "checkout-funnel.spec.ts",
  title:
    "a buyer with an unconfirmed address › who signed in with GitHub pays, and the key, the billing portal and paid lessons wait for the link",
} as const

const CONFIRMED_WHILE_LOADING = {
  spec: "checkout-funnel.spec.ts",
  title: "a buyer with an unconfirmed address › who confirms it while a paid lesson is still loading sees the lesson open by itself",
} as const

const CHECKOUT_LANGUAGE = {
  spec: "checkout-funnel.spec.ts",
  title:
    "Polar's checkout over the page › opens without a dialog of its own, in the buyer's language, with a back button and the consent box left for the buyer",
} as const

const CHECKOUT_CLOSED = {
  spec: "checkout-funnel.spec.ts",
  title: "Polar's checkout over the page › closed without paying leaves the buyer where they were, with the button ready and focused",
} as const

const CHECKOUT_REFUSED = {
  spec: "checkout-funnel.spec.ts",
  title: "Polar's own checkout page › opens instead in a browser that cannot show the checkout over the page",
} as const

const CHECKOUT_HOSTED_PAID = {
  spec: "checkout-funnel.spec.ts",
  title: "Polar's own checkout page › sends a buyer who paid back without Polar's customer session token in any address, signed in or not",
} as const

const KEY_DELAYED = {
  spec: "purchase-activation.spec.ts",
  title:
    "the key after a purchase › a key that does not arrive ends the wait with the support address, and checking again shows it once it is issued",
} as const

const KEY_ARRIVES_IN_PLACE = {
  spec: "purchase-activation.spec.ts",
  title: "the key after a purchase › a key that arrives while the licence page is open shows its machine limit at once, without a reload",
} as const

const CHECKOUT_POLICY = {
  spec: "content-security-policy.spec.ts",
  title:
    "content security policy › a customer pays in Polar's checkout over the workspace under its policy, which frames only Polar's checkout",
} as const

const purchaseTest = (tier: License["select"]["tier"]) =>
  ({
    spec: "purchase-activation.spec.ts",
    title: `the key after a purchase › a ${tier} purchase grants the licence and its key, and its email says how to start`,
  }) as const

const BUY_CORE = purchaseTest(LICENSE.TIER.CORE)

const BUY_COMPLETE_WITH_KEY = purchaseTest(LICENSE.TIER.COMPLETE)

const BUY_AGENCY = purchaseTest(LICENSE.TIER.AGENCY)

export const REGIONAL_CHECKOUT = {
  spec: "checkout-prices.spec.ts",
  title:
    "checkout at a reduced price › a buyer from a regional-price country pays the whole-dollar price the cards show, or the full price after declining it",
} as const

const fullPriceCheckout = (tier: License["select"]["tier"]) =>
  ({
    spec: "checkout-prices.spec.ts",
    title: `checkout at the full price › a ${tier} checkout charges the full price to the signed-in account, and the ticked consent ends in an active ${tier} licence and its confirmation`,
  }) as const

const FULL_PRICE_CHECKOUTS = [
  fullPriceCheckout(LICENSE.TIER.CORE),
  fullPriceCheckout(LICENSE.TIER.COMPLETE),
  fullPriceCheckout(LICENSE.TIER.AGENCY),
] as const

const POLISH_CHECKOUT = {
  spec: "checkout-prices.spec.ts",
  title: "checkout at the full price › a buyer on the Polish site checks out in Polish and receives the purchase confirmation in Polish",
} as const

const orderWebhookTest = (title: string) =>
  ({ spec: "license-webhooks.spec.ts", title: `licence webhooks for an order › ${title}` }) as const

const SECOND_CHECKOUT = {
  spec: "purchase-activation.spec.ts",
  title: "activation after a payment › a page left open after buying refuses a second checkout and shows the license instead",
} as const

const BUYER_PROFILE = {
  spec: "admin-users.spec.ts",
  title: "admin reads a buyer's licence, consent, first uses and refund terms on the profile",
} as const

export const LICENSE_PURCHASE_FLOWS = [
  {
    feature: FLOW_FEATURE.PURCHASE,
    id: "tanstack-start-page",
    outcome:
      "/tanstack-start, linked from the homepage's pricing, its FAQ and the footer, shows the CLI's command, the project its default answers write and a comparison with supastarter, MakerKit and TanStarter, and leads to pricing",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "product-pages.spec.ts",
        title:
          "the TanStack Start page, linked from the pricing, shows the command, the project it writes and the comparison, and leads to pricing",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.PURCHASE,
    id: "open-source-page",
    outcome: "/open-source links the MIT repository, shows the clone command and compares cloning this site with generating a project",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "product-pages.spec.ts",
        title: "the open-source page in German links the repository, shows the clone command and compares it with the CLI",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.PURCHASE,
    id: "tier-from-landing-survives-sign-up",
    outcome:
      "A signed-out visitor who picks a tier on the landing page signs up, and the link in the confirmation email signs them in on the offer of that tier",
    status: FLOW_STATUS.COVERED,
    tests: [BUY_COMPLETE],
  },
  {
    feature: FLOW_FEATURE.PURCHASE,
    id: "tier-summary-on-sign-up",
    outcome:
      "Sign-up opened with a tier in its return path shows that tier, its price, the two steps to buying it and the refund terms in place of the description, and without a tier keeps the description",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "sign-up-order-summary.spec.ts",
        title: "sign-up order summary › a tier in the redirect sums up the order with the price from Polar in place of the description",
      },
      { spec: "sign-up-order-summary.spec.ts", title: "sign-up order summary › without a tier the page keeps the description" },
    ],
  },
  {
    feature: FLOW_FEATURE.PURCHASE,
    id: "tier-from-landing-signed-in",
    outcome: "A signed-in admin or customer who picks a tier on the landing page goes straight to its offer",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "checkout-funnel.spec.ts",
        title: "checkout funnel › a signed-in admin who picks a tier on the landing page skips sign-in and opens the offer",
      },
      {
        spec: "checkout-funnel.spec.ts",
        title: "checkout funnel › a signed-in customer who picks a tier on the landing page skips sign-in and opens the offer",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.PURCHASE,
    id: "consent-required",
    outcome:
      "A tier button opens Polar's checkout straight away over the page, without a dialog of the site, and the consent to immediate supply is the box on Polar's page that the site leaves empty for the buyer",
    status: FLOW_STATUS.COVERED,
    tests: [CHECKOUT_LANGUAGE],
  },
  {
    feature: FLOW_FEATURE.PURCHASE,
    id: "checkout-overlay-paid",
    outcome:
      "A buyer who pays in Polar's checkout over the page lands on Payment received and the Get started steps without a reload, under a policy that frames only Polar's checkout",
    status: FLOW_STATUS.COVERED,
    tests: [BUY_COMPLETE, CHECKOUT_POLICY],
  },
  {
    feature: FLOW_FEATURE.PURCHASE,
    id: "checkout-overlay-closed",
    outcome:
      "A buyer who closes Polar's checkout without paying stays on the page they were on, with focus back on the button they pressed and the button ready again",
    status: FLOW_STATUS.COVERED,
    tests: [CHECKOUT_CLOSED],
  },
  {
    feature: FLOW_FEATURE.PURCHASE,
    id: "checkout-overlay-refused",
    outcome:
      "When Polar refuses to open its checkout over the page, the button takes the buyer to Polar's own checkout page for the same checkout",
    status: FLOW_STATUS.COVERED,
    tests: [CHECKOUT_REFUSED],
  },
  {
    feature: FLOW_FEATURE.PURCHASE,
    id: "checkout-hosted-paid",
    outcome:
      "A buyer who pays on Polar's own checkout page comes back to Payment received at an address without the customer session token Polar appends, and a signed-out buyer signs in through a link that does not carry it either",
    status: FLOW_STATUS.COVERED,
    tests: [CHECKOUT_HOSTED_PAID],
  },
  {
    feature: FLOW_FEATURE.PURCHASE,
    id: "unconfirmed-buyer-gates",
    outcome:
      "A buyer signed in through GitHub or Google with an address the provider has not confirmed pays, sees no key and no paid lesson until the link is opened, and the customer portal refuses them",
    status: FLOW_STATUS.COVERED,
    tests: [UNCONFIRMED_BUYER, CONFIRMED_WHILE_LOADING],
  },
  {
    feature: FLOW_FEATURE.PURCHASE,
    id: "buy-complete",
    outcome:
      "A buyer consents and checks out Complete, and once order.paid arrives the page says the licence is active, the confirmation email arrives and /app/license shows Complete",
    status: FLOW_STATUS.COVERED,
    tests: [BUY_COMPLETE],
  },
  {
    feature: FLOW_FEATURE.PURCHASE,
    id: "buy-core",
    outcome: "A buyer consents and checks out Core, and ends with an active Core licence, its confirmation email and Core on /app/license",
    status: FLOW_STATUS.COVERED,
    tests: [fullPriceCheckout(LICENSE.TIER.CORE), SECOND_CHECKOUT, BUY_CORE],
  },
  {
    feature: FLOW_FEATURE.PURCHASE,
    id: "buy-agency",
    outcome:
      "A buyer consents and checks out Agency, and ends with an active Agency licence, its confirmation email and Agency on /app/license",
    status: FLOW_STATUS.COVERED,
    tests: [fullPriceCheckout(LICENSE.TIER.AGENCY), BUY_AGENCY],
  },
  {
    feature: FLOW_FEATURE.PURCHASE,
    id: "checkout-full-price",
    outcome:
      "Outside the regional-pricing countries, the checkout Polar receives for each tier charges its full price from PRICING.TIER_PRICES",
    status: FLOW_STATUS.COVERED,
    tests: [...FULL_PRICE_CHECKOUTS],
  },
  {
    feature: FLOW_FEATURE.PURCHASE,
    id: "checkout-regional-price",
    outcome:
      "A buyer in a regional-pricing country who keeps the offer is charged the whole-dollar regional price the cards show at checkout, and one who declines it the full price",
    status: FLOW_STATUS.COVERED,
    tests: [REGIONAL_CHECKOUT],
  },
  {
    feature: FLOW_FEATURE.PURCHASE,
    id: "pricing-trust",
    outcome:
      "The landing page anchors the Core price, lifetime updates and the refund period under the hero, marks the recommended tier, and says under the tiers who sells, how tax works, when a refund applies and that the CLI is in beta",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "regional-pricing.spec.ts",
        title: "anchors the regional price under the hero and says under the tiers who sells, how tax works, the refund and the beta",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.PURCHASE,
    id: "tier-structured-data",
    outcome:
      "The landing page describes each tier to search engines as a product whose offer carries its regular price from Polar in the currency the page shows",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "regional-pricing.spec.ts",
        title: "the landing page describes each tier as a product at its regular price from Polar in the currency the page shows",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.PURCHASE,
    id: "regional-price-display",
    outcome:
      "A visitor from a regional-pricing country sees the regional price as text beside a regional pricing label, with nothing struck through, before any script runs, can decline it, and the choice survives a reload and a client-side visit",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "regional-pricing.spec.ts",
        title: "shows the regional price beside a regional pricing label, strikes nothing through and remembers a decline",
      },
      {
        spec: "regional-pricing.spec.ts",
        title: "writes the regional price, its label and the offer into the page as text before any script runs",
      },
      { spec: "regional-pricing.spec.ts", title: "keeps regional pricing on a client-side visit to the landing page" },
    ],
  },
  {
    feature: FLOW_FEATURE.PURCHASE,
    id: "checkout-prefilled",
    outcome: "The Polar checkout opens with the account's email, the buyer's locale and the account as Polar's external customer",
    status: FLOW_STATUS.COVERED,
    tests: [...FULL_PRICE_CHECKOUTS, CHECKOUT_LANGUAGE],
  },
  {
    feature: FLOW_FEATURE.PURCHASE,
    id: "consent-reaches-polar",
    outcome: "The consent the buyer ticks on Polar's checkout reaches the order's withdrawal-consent field and is stored on the licence",
    status: FLOW_STATUS.COVERED,
    tests: [...FULL_PRICE_CHECKOUTS, BUYER_PROFILE],
  },
  {
    feature: FLOW_FEATURE.PURCHASE,
    id: "order-paid-grants-licence",
    outcome:
      "A signed order.paid webhook for a licence product creates an active licence of that tier for the account named as the external customer",
    status: FLOW_STATUS.COVERED,
    tests: [BUY_COMPLETE, BUYER_PROFILE],
  },
  {
    feature: FLOW_FEATURE.PURCHASE,
    id: "key-issued",
    outcome: "The key from the benefit_grant.created webhook appears on /app/license with the CLI commands, each with a copy button",
    status: FLOW_STATUS.COVERED,
    tests: [BUY_CORE, BUY_COMPLETE_WITH_KEY, BUY_AGENCY],
  },
  {
    feature: FLOW_FEATURE.PURCHASE,
    id: "key-arrives-in-place",
    outcome:
      "A key that arrives while /app/license is open appears there with its machine limit, without a reload and without a limit of zero",
    status: FLOW_STATUS.COVERED,
    tests: [KEY_ARRIVES_IN_PLACE],
  },
  {
    feature: FLOW_FEATURE.PURCHASE,
    id: "key-delayed",
    outcome:
      "A key that has not arrived a minute after /app/license opened stops the wait and says to check again or email support, and Check again shows it once it is issued",
    status: FLOW_STATUS.COVERED,
    tests: [KEY_DELAYED],
  },
  {
    feature: FLOW_FEATURE.PURCHASE,
    id: "confirmation-get-started",
    outcome:
      "The purchase confirmation says how to start, with the licence page, the activate and init commands and the CLI guide, and links the courses for Complete and Agency only",
    status: FLOW_STATUS.COVERED,
    tests: [BUY_CORE, BUY_COMPLETE_WITH_KEY, BUY_AGENCY],
  },
  {
    feature: FLOW_FEATURE.PURCHASE,
    id: "confirmation-with-consent",
    outcome: "With the consent, the purchase confirmation names the tier and says that the right of withdrawal does not apply",
    status: FLOW_STATUS.COVERED,
    tests: [BUY_COMPLETE],
  },
  {
    feature: FLOW_FEATURE.PURCHASE,
    id: "confirmation-without-consent",
    outcome: "Without the consent, the purchase confirmation states the right of withdrawal and its period",
    status: FLOW_STATUS.COVERED,
    tests: [orderWebhookTest("without the consent, the purchase confirmation states the right of withdrawal and its period")],
  },
  {
    feature: FLOW_FEATURE.PURCHASE,
    id: "activation-pending",
    outcome:
      "After paying, before the webhook, the buyer sees Payment received, and after a minute without the licence a message with the contact email, the checkout reference and Check again",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "purchase-activation.spec.ts",
        title: "activation after a payment › a slow activation ends in an honest message with the contact email and checkout reference",
      },
      {
        spec: "purchase-activation.spec.ts",
        title: "activation after a payment › a browser clock five minutes behind the server hydrates the activation the server rendered",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.PURCHASE,
    id: "second-checkout-refused",
    outcome:
      "An account with an active licence that opens another checkout for its own or a lower tier is refused and shown its licence, and the landing page no longer offers it checkout",
    status: FLOW_STATUS.COVERED,
    tests: [SECOND_CHECKOUT],
  },
  {
    feature: FLOW_FEATURE.PURCHASE,
    id: "webhook-duplicate",
    outcome: "A second delivery of the same order.paid leaves one licence and sends one confirmation email",
    status: FLOW_STATUS.COVERED,
    tests: [orderWebhookTest("a second delivery of the same order.paid leaves one licence with its key and sends one confirmation")],
  },
  {
    feature: FLOW_FEATURE.PURCHASE,
    id: "webhook-out-of-order",
    outcome: "A benefit_grant.created that arrives before its order.paid still ends with one active licence holding the key",
    status: FLOW_STATUS.COVERED,
    tests: [orderWebhookTest("a key granted before its order.paid is refused until the order arrives, and Polar's retry then attaches it")],
  },
  {
    feature: FLOW_FEATURE.PURCHASE,
    id: "unmatched-order-alert",
    outcome: "An order.paid whose customer maps to no account grants nothing and emails the owner an alert with the order and the tier",
    status: FLOW_STATUS.COVERED,
    tests: [orderWebhookTest("an order.paid whose customer has no account grants nothing and emails the owner the order and its tier")],
  },
  {
    feature: FLOW_FEATURE.PURCHASE,
    id: "non-licence-order",
    outcome: "An order.paid for a product that is not a licence grants no licence",
    status: FLOW_STATUS.COVERED,
    tests: [orderWebhookTest("an order.paid for a product that is not a licence grants no licence and sends no confirmation")],
  },
  {
    feature: FLOW_FEATURE.SECURITY,
    id: "webhook-signature",
    outcome: "A Polar webhook with a missing or wrong signature is refused and changes nothing",
    status: FLOW_STATUS.COVERED,
    tests: [orderWebhookTest("a Polar webhook with a missing or wrong signature is refused and changes nothing")],
  },
  {
    feature: FLOW_FEATURE.I18N,
    id: "localized-checkout",
    outcome: "A buyer on /pl-PL gets the Polar checkout in Polish and receives the purchase confirmation in Polish",
    status: FLOW_STATUS.COVERED,
    tests: [POLISH_CHECKOUT, CHECKOUT_LANGUAGE],
  },
] as const satisfies readonly E2e["flow"][]
