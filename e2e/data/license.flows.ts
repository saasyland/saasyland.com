import { FLOW_FEATURE, FLOW_STATUS } from "~/e2e/data/flows"
import { LICENSE_PURCHASE_FLOWS, REGIONAL_CHECKOUT } from "~/e2e/data/license.purchase.flows"
import type { E2e } from "~/e2e/e2e.types"

const UPGRADE = {
  spec: "checkout-prices.spec.ts",
  title: "checkout of an upgrade › a Core owner who picks Complete pays the difference and keeps the key, now with Complete's machines",
} as const

const refundWebhookTest = (title: string) =>
  ({ spec: "license-webhooks.spec.ts", title: `licence webhooks for a refund › ${title}` }) as const

const revokedKeyWebhookTest = (title: string) =>
  ({ spec: "license-webhooks.spec.ts", title: `licence webhooks for a revoked key › ${title}` }) as const

const disputeWebhookTest = (title: string) =>
  ({ spec: "license-webhooks.spec.ts", title: `licence webhooks for a payment dispute › ${title}` }) as const

const cliBundleTest = (title: string) => ({ spec: "cli-licence-api.spec.ts", title: `CLI licence API bundles › ${title}` }) as const

const cliRefusalTest = (title: string) => ({ spec: "cli-licence-api.spec.ts", title: `CLI licence API refusals › ${title}` }) as const

const cliApiTest = (title: string) => ({ spec: "cli-licence-api.spec.ts", title: `CLI licence API › ${title}` }) as const

const REFUND_STOPS_KEY = refundWebhookTest(
  "a refund stops the key: the licence page says so and the CLI licence API refuses it with licenseRefunded",
)

const REVOKED_KEY = revokedKeyWebhookTest(
  "a revoked licence key marks the licence inactive, and the CLI licence API refuses the key with licenseRevoked",
)

const REFUND_NOTICE = refundWebhookTest(
  "a full refund emails the buyer once that the licence has ended, whether Polar's revocation of the key arrives before or after it",
)

const LOST_DISPUTE = disputeWebhookTest(
  "a lost payment dispute ends the licence: the licence page says so, the CLI licence API refuses the key with licenseRevoked and the buyer is told once",
)

const WON_DISPUTE = disputeWebhookTest(
  "a won payment dispute keeps the licence: the key that Polar revoked works again in the CLI, and no email goes out",
)

const REVOCATION_NOTICE = revokedKeyWebhookTest(
  "a revoked licence key emails the buyer once that the licence is no longer active, with the Commercial Licence",
)

const publishedCliTest = (title: string) => ({ spec: "published-cli.spec.ts", title: `published CLI › ${title}` }) as const

const SLOT_LIMIT = cliApiTest("refuses the machine after the tier's limit with activationLimitReached and the machines that hold the slots")

const FIRST_USE_LESSON = {
  spec: "withdrawal.spec.ts",
  title:
    "the right of withdrawal › a buyer who opens a paid lesson has used the purchase from that moment, and neither a free preview nor a pointer resting on the paid lesson's link counts",
} as const

const CLI_MACHINE = {
  spec: "cli-licence-api.spec.ts",
  title: "CLI licence API › activates, reuses, validates and releases a machine for the CLI through the Worker",
} as const

const CLI_BUNDLE = cliBundleTest("signs a URL to a release's bundle that the Worker serves with the digest and size it promised")

const REFUNDED_LICENCE = {
  spec: "purchase-activation.spec.ts",
  title:
    "the licence page after a purchase › a refunded licence says so without its key, commands or a pending key, offers a new one on the licence page and is named on the overview",
} as const

const WITHDRAWAL_SIGNED_OUT = {
  spec: "withdrawal.spec.ts",
  title:
    "withdrawal function › a signed-out buyer withdraws through the link in the purchase confirmation and gets the acknowledgement by email, and replies reach the right person",
} as const

const WITHDRAWAL_SIGNED_IN = {
  spec: "withdrawal.spec.ts",
  title:
    "withdrawal function › a signed-in buyer withdraws from the licence page with the account's details filled in, and the admin sees the statement",
} as const

const WITHDRAWAL_LINKS = {
  spec: "withdrawal.spec.ts",
  title: "the way to the withdrawal function › the footer of every page and the Refund Policy lead to the withdrawal function",
} as const

const WITHDRAWAL_FOOT_LINKS = {
  spec: "withdrawal.spec.ts",
  title:
    "the way to the withdrawal function › the sign-in page, the admin console and the customer workspace lead to the withdrawal function from the foot of each page",
} as const

export const LICENSE_FLOWS = [
  ...LICENSE_PURCHASE_FLOWS,
  {
    feature: FLOW_FEATURE.AFTER_SALE,
    id: "change-email-polar-customer",
    outcome:
      "A buyer who changes their email address has the new address on their customer record in Polar once they verify it, so Polar's receipts and later emails reach it",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "license.spec.ts",
        title: "a buyer's new email reaches their customer record in Polar once the new address is verified",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.I18N,
    id: "localized-dates",
    outcome: "Every locale shows the licence's dates and times as the server printed them, without a hydration mismatch",
    status: FLOW_STATUS.COVERED,
    tests: [{ spec: "license.spec.ts", title: "display preferences › every locale hydrates the date and time the server printed" }],
  },
  {
    feature: FLOW_FEATURE.AFTER_SALE,
    id: "refund-revokes",
    outcome:
      "An order.refunded webhook marks the licence refunded, /app/license says the key no longer works, and the CLI is refused with licenseRefunded",
    status: FLOW_STATUS.COVERED,
    tests: [REFUND_STOPS_KEY, REFUNDED_LICENCE],
  },
  {
    feature: FLOW_FEATURE.AFTER_SALE,
    id: "refunded-licence-page",
    outcome:
      "A refunded licence on /app/license says so without the key, the commands or a pending key, and offers a new licence and support",
    status: FLOW_STATUS.COVERED,
    tests: [REFUNDED_LICENCE],
  },
  {
    feature: FLOW_FEATURE.AFTER_SALE,
    id: "partial-refund-keeps-licence",
    outcome: "A partially refunded order keeps its licence active",
    status: FLOW_STATUS.COVERED,
    tests: [refundWebhookTest("a partial refund keeps the licence active and its key working")],
  },
  {
    feature: FLOW_FEATURE.AFTER_SALE,
    id: "withdrawal-signed-out",
    outcome:
      "A signed-out buyer follows Withdraw from contract here from the purchase confirmation, gives a name, the email address for the acknowledgement and the order number, presses Confirm withdrawal, sees the receipt with the time it arrived, and receives the acknowledgement with the statement and its time by email, while the site's contact address is told which licence it concerns; a reply to the purchase confirmation or the acknowledgement goes to the support address, and a reply to the notification goes to the buyer",
    status: FLOW_STATUS.COVERED,
    tests: [WITHDRAWAL_SIGNED_OUT],
  },
  {
    feature: FLOW_FEATURE.AFTER_SALE,
    id: "withdrawal-signed-in",
    outcome:
      "A signed-in buyer opens Withdraw from contract here on /app/license, which says whether the right still applies, finds the account's name, email address and order number filled in, presses Confirm withdrawal, sees the receipt and then the time the statement arrived on the card, receives the acknowledgement, and the admin sees the statement on the buyer's profile",
    status: FLOW_STATUS.COVERED,
    tests: [WITHDRAWAL_SIGNED_IN],
  },
  {
    feature: FLOW_FEATURE.AFTER_SALE,
    id: "first-use-paid-lesson",
    outcome:
      "A buyer whose licence unlocks the courses opens a free preview and rests the pointer on a paid lesson's link, which loads that lesson ahead without its video or materials, and the withdrawal card on /app/license still offers the full refund before first use; after they open a paid lesson, the card says they first used the purchase then, by opening a paid lesson",
    status: FLOW_STATUS.COVERED,
    tests: [FIRST_USE_LESSON],
  },
  {
    feature: FLOW_FEATURE.AFTER_SALE,
    id: "withdrawal-links",
    outcome:
      "The footer of every public page, the foot of every sign-in, admin console and customer workspace page, and the Refund Policy link Withdraw from contract here to /withdrawal",
    status: FLOW_STATUS.COVERED,
    tests: [WITHDRAWAL_LINKS, WITHDRAWAL_FOOT_LINKS],
  },
  {
    feature: FLOW_FEATURE.AFTER_SALE,
    id: "withdrawal-unmatched",
    outcome:
      "A statement whose order number and email address match no active licence is still stored and acknowledged, and the site's contact address is asked to find the order by hand",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "withdrawal.spec.ts",
        title:
          "a withdrawal statement without signing in › a statement whose order number and email address match no licence is still acknowledged, and the contact address is asked to find the order by hand",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.I18N,
    id: "withdrawal-localized",
    outcome: "A statement sent from a page in another language gets its acknowledgement of receipt in that language",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "withdrawal.spec.ts",
        title:
          "a withdrawal statement without signing in › a statement sent from the Polish page gets its acknowledgement of receipt in Polish",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.AFTER_SALE,
    id: "benefit-revoked",
    outcome: "A benefit_grant.revoked webhook marks the licence revoked, /app/license says so, and the CLI is refused with licenseRevoked",
    status: FLOW_STATUS.COVERED,
    tests: [REVOKED_KEY],
  },
  {
    feature: FLOW_FEATURE.AFTER_SALE,
    id: "refund-notice",
    outcome:
      "A full refund emails the buyer once that the licence has ended, with the amount refunded and a link to the licence page, however often Polar delivers it, and Polar's revocation of the refunded key sends no second email",
    status: FLOW_STATUS.COVERED,
    tests: [REFUND_NOTICE],
  },
  {
    feature: FLOW_FEATURE.AFTER_SALE,
    id: "revocation-notice",
    outcome:
      "A benefit_grant.revoked webhook for an order that was not refunded emails the buyer once that the licence is no longer active, with a link to the Commercial Licence",
    status: FLOW_STATUS.COVERED,
    tests: [REVOCATION_NOTICE],
  },
  {
    feature: FLOW_FEATURE.AFTER_SALE,
    id: "chargeback",
    outcome:
      "A chargeback revokes the licence, and the CLI is refused: when Polar revokes the key after a lost dispute the licence ends and the buyer is told",
    status: FLOW_STATUS.COVERED,
    tests: [LOST_DISPUTE],
  },
  {
    feature: FLOW_FEATURE.AFTER_SALE,
    id: "dispute-won",
    outcome:
      "When Polar revokes the key after a dispute the seller won, the licence stays active, the key works again in the CLI and no email goes out",
    status: FLOW_STATUS.COVERED,
    tests: [WON_DISPUTE],
  },
  {
    feature: FLOW_FEATURE.AFTER_SALE,
    id: "first-use-recorded",
    outcome:
      "The first CLI activation and the first template download are recorded on the licence and shown on the buyer's profile, with the refund terms that follow from them",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "admin-users.spec.ts",
        title: "admin reads the first CLI activation and the first template download on the buyer's profile, and the refund terms they end",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ADMIN_PAYMENTS,
    id: "admin-unlicensed-orders",
    outcome:
      "The admin dashboard lists the paid licence orders without a licence, with the customer, the amount and a link to the order in Polar",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "license.spec.ts",
        title: "admin finds a paid licence order without a licence on the dashboard, linked to the order in Polar",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ADMIN_PAYMENTS,
    id: "admin-assign-unlicensed-order",
    outcome:
      "The admin assigns a paid licence order that matches no account to an existing account from the dashboard: Polar's customer is linked to the account, the account holds the licence with the key Polar issued, the buyer gets the purchase confirmation, the order leaves the list and the audit log names the admin and the order",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "admin-licence-tools.spec.ts",
        title:
          "the admin assigns a paid order that matches no account to the buyer's account: the key Polar issued works in the CLI, the buyer gets the purchase confirmation and the audit log names the admin and the order",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ADMIN_USERS,
    id: "admin-find-licence-key",
    outcome: "The admin pastes a whole licence key into the users search and finds the one account that holds it",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "admin-licence-tools.spec.ts",
        title: "the admin finds the account that holds a licence key by pasting the whole key into the users search",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ADMIN_USERS,
    id: "admin-resend-purchase-confirmation",
    outcome:
      "The admin sends the purchase confirmation of an active licence again from the buyer's profile, within a day of the first, and the audit log names the admin",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "admin-licence-tools.spec.ts",
        title: "the admin sends the purchase confirmation again from the buyer's profile, and the audit log names the admin",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ADMIN_USERS,
    id: "admin-revoke-licence",
    outcome:
      "The admin revokes an active licence from the buyer's profile after confirming: Polar revokes the key, the card says revoked, the CLI licence API refuses the key with licenseRevoked, the buyer gets the revocation notice and the audit log names the admin",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "admin-licence-tools.spec.ts",
        title:
          "the admin revokes a licence from the buyer's profile: the card says it is revoked, the CLI refuses the key with licenseRevoked, the buyer is told by email and the audit log names the admin",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ADMIN_USERS,
    id: "admin-licence-machines",
    outcome:
      "The customers tab counts the machines each licence has activated in Polar against its limit and lists them with their system, and the profile's licence card lists the same machines",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "admin-licence-machines.spec.ts",
        title: "the customers tab and the profile show the machines a licence has activated in Polar, with their system",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ADMIN_USERS,
    id: "admin-licence-opened-lesson",
    outcome: "The profile's licence card names the first paid lesson the licence opened and its course under the time it was opened",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "admin-licence-machines.spec.ts",
        title: "the profile's licence card names the first paid lesson the licence opened and its course",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ADMIN_USERS,
    id: "admin-licence-machines-polar-unavailable",
    outcome: "A licence whose key Polar does not answer for keeps its card and machine limit and says Polar could not be reached",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "admin-licence-machines.spec.ts",
        title: "a licence whose key Polar does not answer for keeps its card and says Polar could not be reached",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.ADMIN_PAYMENTS,
    id: "admin-licence-counts",
    outcome:
      "The admin dashboard counts the licences of each tier in D1 by status: active, revoked and refunded. get-license-counts.test.ts checks the exact counts; the browser test, on a database other tests write, checks that a licence the admin revokes adds to the revoked count",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "admin-dashboard.spec.ts",
        title:
          "the dashboard counts each tier's licences by status, the licence the admin revokes among the revoked ones and every count at least the seeded one",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.LICENCE,
    id: "licence-navigation",
    outcome: "A customer opens Licence from the app navigation and from the phone sidebar, in English and Polish",
    status: FLOW_STATUS.COVERED,
    tests: [
      { spec: "license.spec.ts", title: "customer opens the licence from the app navigation in English and Polish" },
      { spec: "license.spec.ts", title: "customer opens the licence from the mobile app sidebar and signing out protects it" },
    ],
  },
  {
    feature: FLOW_FEATURE.LICENCE,
    id: "licence-offer",
    outcome: "An account without a licence sees Get your licence instead of a key",
    status: FLOW_STATUS.COVERED,
    tests: [
      { spec: "license.spec.ts", title: "customer opens the licence from the app navigation in English and Polish" },
      {
        spec: "license.spec.ts",
        title:
          "cached data when the account changes › a client navigation once the cached session is stale after another account signs in shows that account's licence, not the previous one's",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.LICENCE,
    id: "licence-on-overview",
    outcome: "The /app overview shows a licence holder their tier and the licence's status, with a link to /app/license",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "license.spec.ts",
        title: "a licence holder › sees the tier and the status of the licence on the overview, with a link to the licence page",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.LICENCE,
    id: "licence-prices",
    outcome: "The offer on /app/license shows each tier's full price, or its regional price in a regional-pricing country",
    status: FLOW_STATUS.COVERED,
    tests: [
      { spec: "license.spec.ts", title: "the licence offer › shows each tier's full price outside the regional-pricing countries" },
      {
        spec: "license.spec.ts",
        title:
          "the licence offer › in a regional-pricing country › shows each tier's regional price beside a regional pricing label, with nothing struck through",
      },
      REGIONAL_CHECKOUT,
    ],
  },
  {
    feature: FLOW_FEATURE.LICENCE,
    id: "licence-key-and-machines",
    outcome: "A licence holder sees the key and each machine with its label and activation time",
    status: FLOW_STATUS.COVERED,
    tests: [
      { spec: "license.spec.ts", title: "display preferences › a saved time zone moves every time in the app and names the zone" },
      {
        spec: "license.spec.ts",
        title:
          "cached data when the account changes › signing out and signing in as another account leaves none of the first account's data",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.LICENCE,
    id: "first-steps",
    outcome:
      "After a purchase, the licence page lists the steps to a first project with a button to copy the key and each command, and the steps tick off as the key is activated and used to generate a project",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "purchase-activation.spec.ts",
        title:
          "the licence page after a purchase › the first steps tick off as the buyer copies the key, activates it and generates a project",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.LICENCE,
    id: "free-slot",
    outcome:
      "Freeing a machine's slot on /app/license, from a button named after the machine and after a confirmation, lowers the count, and that machine is then refused with activationNotFound",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "license.spec.ts",
        title:
          "a licence holder › frees a machine's slot on the licence page, which lowers the count, and that machine is then refused with activationNotFound",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.LICENCE,
    id: "upgrade-tier",
    outcome:
      "A Core holder opens the upgrade to Complete from the licence page, pays the higher tier's price less what the order copies in D1 say was paid, and keeps the same key with Complete's machine limit",
    status: FLOW_STATUS.COVERED,
    tests: [UPGRADE],
  },
  {
    feature: FLOW_FEATURE.LICENCE,
    id: "upgrade-price-older-order",
    outcome:
      "A holder whose licence order was copied before the copy kept its subtotal, net amount and refunded tax is offered the same upgrade price, read from Polar until orders:backfill-amounts has filled the copy",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "checkout-prices.spec.ts",
        title:
          "checkout of an upgrade › a Core owner whose order was copied before the copy kept its amounts is offered the same upgrade price, read from Polar",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.LICENCE,
    id: "upgrade-activation",
    outcome:
      "After paying an upgrade the page says Payment received until the higher tier applies and then thanks the buyer for that tier, never for the one they had",
    status: FLOW_STATUS.COVERED,
    tests: [UPGRADE],
  },
  {
    feature: FLOW_FEATURE.AFTER_SALE,
    id: "licence-page-polar-unavailable",
    outcome:
      "When Polar does not answer for the key, /app/license still shows the tier and the key, and the machines card says Polar could not be reached, with the tier's machine limit",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "license.spec.ts",
        title:
          "a licence holder keeps the licence page, with the tier, the key and the machine limit, when Polar does not answer for the key",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.AFTER_SALE,
    id: "licence-key-replaced",
    outcome:
      "A licence holder presses Replace key on /app/license and confirms; the page shows a new key, the old key is refused by the CLI licence API, and activating the new key on a machine keeps that machine's slot",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "license.spec.ts",
        title:
          "a licence holder replaces a leaked key on the licence page: the old key is refused, and the new one keeps the machine's slot",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.LICENCE,
    id: "upgrade-refunded",
    outcome:
      "A full refund of an upgrade order puts the licence back on its earlier tier and machine limit, and emails the buyer that the upgrade was refunded and the licence is back on that tier",
    status: FLOW_STATUS.COVERED,
    tests: [
      refundWebhookTest(
        "a full refund of an upgrade puts the licence back on Core and its machine limit, the key still works, and the buyer is told",
      ),
    ],
  },
  {
    feature: FLOW_FEATURE.LICENCE,
    id: "upgrade-dispute-lost",
    outcome:
      "A payment dispute on an upgrade order that closes lost puts the licence back on its earlier tier and machine limit, keeps its key working, and emails the buyer once that the upgrade is no longer active",
    status: FLOW_STATUS.COVERED,
    tests: [
      disputeWebhookTest(
        "a lost payment dispute on an upgrade puts the licence back on Core and its machine limit, the key still works, and the buyer is told once",
      ),
    ],
  },
  {
    feature: FLOW_FEATURE.CLI_API,
    id: "cli-activate-reuse-release",
    outcome:
      "With a valid key a machine activates, activating again keeps its slot, validate succeeds, deactivate frees the slot, and validate then answers activationNotFound",
    status: FLOW_STATUS.COVERED,
    tests: [CLI_MACHINE],
  },
  {
    feature: FLOW_FEATURE.CLI_API,
    id: "cli-read-licence",
    outcome: "The licence endpoint returns the tier, the machine limit, the machines in use and which of them is the caller",
    status: FLOW_STATUS.COVERED,
    tests: [CLI_MACHINE],
  },
  {
    feature: FLOW_FEATURE.CLI_API,
    id: "cli-bundle-download",
    outcome:
      "The bundle endpoint signs a URL to the release's archive, the Worker serves exactly those bytes with the promised SHA-256 and size, a tampered path is refused and an unreleased version answers versionNotFound",
    status: FLOW_STATUS.COVERED,
    tests: [CLI_BUNDLE],
  },
  {
    feature: FLOW_FEATURE.CLI_API,
    id: "cli-bundle-every-answer",
    outcome: "The bundle endpoint accepts every answer the published CLI can send, not only the defaults",
    status: FLOW_STATUS.COVERED,
    tests: [cliBundleTest("signs a bundle for every answer the published CLI can send, not only the defaults"), CLI_BUNDLE],
  },
  {
    feature: FLOW_FEATURE.CLI_API,
    id: "cli-unknown-key",
    outcome: "A key the site never issued is refused with invalidLicenseKey",
    status: FLOW_STATUS.COVERED,
    tests: [cliRefusalTest("refuses a key the site never issued")],
  },
  {
    feature: FLOW_FEATURE.CLI_API,
    id: "cli-slot-limit",
    outcome: "The machine after the tier's limit is refused with activationLimitReached and stores no credentials",
    status: FLOW_STATUS.COVERED,
    tests: [
      SLOT_LIMIT,
      publishedCliTest("is refused the machine after the tier's limit with activationLimitReached and stores no credentials"),
    ],
  },
  {
    feature: FLOW_FEATURE.CLI_API,
    id: "cli-ci-slots",
    outcome: "A CI machine named by its repository takes one slot for that repository and keeps it on every run",
    status: FLOW_STATUS.COVERED,
    tests: [cliApiTest("keeps one slot for a CI machine named by its repository on every run, and gives another repository its own")],
  },
  {
    feature: FLOW_FEATURE.CLI_API,
    id: "cli-refunded-key",
    outcome: "The key of a refunded licence is refused with licenseRefunded, and the CLI removes its credentials",
    status: FLOW_STATUS.COVERED,
    tests: [
      publishedCliTest("loses the key of a refunded licence, refused with licenseRefunded, and removes its credentials"),
      REFUND_STOPS_KEY,
    ],
  },
  {
    feature: FLOW_FEATURE.CLI_API,
    id: "cli-revoked-key",
    outcome: "The key of a revoked licence is refused with licenseRevoked",
    status: FLOW_STATUS.COVERED,
    tests: [REVOKED_KEY],
  },
  {
    feature: FLOW_FEATURE.CLI_API,
    id: "cli-rate-limit",
    outcome: "Requests over the limit for one address or one key within the period are refused with rateLimited and a Retry-After",
    status: FLOW_STATUS.COVERED,
    tests: [cliRefusalTest("refuses requests over the limit for one address or one key with rateLimited and a Retry-After")],
  },
  {
    feature: FLOW_FEATURE.CLI_API,
    id: "cli-invalid-request",
    outcome: "A malformed request, a body over the size limit or a path the contract does not name is refused with invalidRequest",
    status: FLOW_STATUS.COVERED,
    tests: [
      cliRefusalTest("refuses a malformed request with invalidRequest"),
      cliRefusalTest("answers invalidRequest in JSON on a path the contract does not name"),
    ],
  },
  {
    feature: FLOW_FEATURE.CLI_API,
    id: "cli-polar-unavailable",
    outcome: "When Polar cannot be reached, the API answers serviceUnavailable with a Retry-After",
    status: FLOW_STATUS.COVERED,
    tests: [cliRefusalTest("answers serviceUnavailable with a Retry-After when Polar cannot be reached")],
  },
  {
    feature: FLOW_FEATURE.CLI_API,
    id: "cli-published-commands",
    outcome:
      "The published CLI activates with the key and writes its credentials, whoami shows the machine, and deactivate frees the slot and removes the credentials",
    status: FLOW_STATUS.COVERED,
    tests: [
      publishedCliTest(
        "activates with the key and writes its credentials, whoami shows the machine, and deactivate frees the slot and removes them",
      ),
      CLI_MACHINE,
    ],
  },
  {
    feature: FLOW_FEATURE.CLI_API,
    id: "cli-init-project",
    outcome: "The published CLI's init, with an activated licence, downloads the bundle for the chosen answers and writes the project",
    reason:
      "The published CLI writes a project only from a bundle whose digest equals the one its release pinned in its bundle-digests.json, so the one bundle it accepts is its release's own, built from the private, unlicensed @saasyland/templates; this repository is public and cannot hold that bundle, the browser suite's Worker holds only a fixture bundle, and it serves plain http where the API contract requires an https bundle URL. The CLI repository's init.smoke.test.ts runs the built CLI's init against a bundle built from the release's templates and served over https from a local storage, cli-licence-api.spec.ts checks the URL, digest and size the Worker signs for a bundle, and after each production deploy src/lib/ci/verify-cli-journey.ts runs the published CLI's init --dry-run with a test licence against saasyland.com, which downloads and checks that bundle and plans the project without writing it.",
    status: FLOW_STATUS.MISSING,
  },
  {
    feature: FLOW_FEATURE.AFTER_SALE,
    id: "support-perks",
    outcome:
      "A Complete or Agency holder sees on /app and in the purchase confirmation how to claim priority support, and an Agency holder how to book the architecture call, by email to the support address with the subject the copy names",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "license.spec.ts",
        title:
          "a licence holder › an Agency holder finds how to claim priority support and book the architecture call on the overview and in the purchase email",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.LICENCE,
    id: "overview-licence-summary",
    outcome:
      "A licence holder's overview shows the tier, its status and the machines in use of the limit with a link to the licence page, and a quick start with the next CLI command to copy",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "workspace-overview.spec.ts",
        title:
          "workspace overview › a licence holder sees the licence, the next command, the latest order and resumes the course they opened last",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.LICENCE,
    id: "overview-without-licence",
    outcome: "An account without a licence sees on the overview an empty state that leads to the pricing, and no quick start",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "workspace-overview.spec.ts",
        title: "workspace overview › an account without a licence sees empty states that lead to the pricing and the courses",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.LICENCE,
    id: "licence-key-reveal",
    outcome:
      "The licence page hides the key until the holder shows it, copies it either way, and lists the machines in a table beside the setup steps",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "workspace-overview.spec.ts",
        title: "workspace overview › the licence page hides the key until asked and lists the machines in a table",
      },
    ],
  },
] as const satisfies readonly E2e["flow"][]
