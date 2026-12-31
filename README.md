<div align="center">

# SaaSy Land: open-source TanStack Start SaaS starter kit

**The code behind [saasyland.com](https://saasyland.com), free under the MIT licence.**

Sign-in, Polar checkout and licence keys, an admin console, a customer workspace, docs, a blog and video courses, in 9 languages on Cloudflare Workers, with 100% code coverage.

[![Deploy](https://github.com/saasyland/saasyland.com/actions/workflows/deploy.yml/badge.svg)](https://github.com/saasyland/saasyland.com/actions/workflows/deploy.yml) [![E2E (full)](https://github.com/saasyland/saasyland.com/actions/workflows/e2e-full.yml/badge.svg)](https://github.com/saasyland/saasyland.com/actions/workflows/e2e-full.yml) [![Test coverage](https://img.shields.io/badge/coverage-100%25-brightgreen)](content/docs/testing/coverage.en-US.mdx) [![Languages](https://img.shields.io/badge/languages-9-blue)](#localization-and-content) [![Licence: MIT](https://img.shields.io/badge/licence-MIT-blue)](LICENSE)

[**Get the CLI**](https://saasyland.com/tanstack-start?utm_source=github&utm_medium=readme&utm_campaign=get-the-cli) · [**Pricing**](https://saasyland.com/?utm_source=github&utm_medium=readme&utm_campaign=pricing#pricing) · [**Live site**](https://saasyland.com) · [**Docs**](https://saasyland.com/docs) · [**CLI docs**](https://saasyland.com/docs/cli) · [**Licence**](#licensing) · [**Roadmap**](content/docs/project/roadmap.en-US.mdx)

</div>

> [!NOTE]
> **This repository is the website, not the CLI.** It is the MIT-licensed source of saasyland.com, free to fork. The [SaaSy Land CLI](#the-saasy-land-cli), sold separately, writes a new project in the stack you choose.

[![A scroll through the SaaSy Land landing page, from the headline and the admin console tour down to the pricing](.github/assets/landing-page-tour.webp)](.github/assets/landing-page.jpg)

The landing page in December 2026. [View the full page](.github/assets/landing-page.jpg).

![A walk through the customer workspace: the overview with the licence, the quick start and the paid order, the licence key with the CLI commands and the activated machine, and the security settings](.github/assets/workspace-tour.webp)

The customer workspace in December 2026, signed in as a test customer with a Complete licence. [More screenshots](#customer-workspace).

![A walk through the admin console: the dashboard down to its charts and newest users, the orders grid, an order's page, the users and the courses](.github/assets/admin-console-tour.webp)

The admin console in December 2026, signed in as the test administrator. [More screenshots](#admin-console).

**Product:** [What's inside](#whats-inside) · [Screenshots](#screenshots) · [Quick start](#quick-start) · [Features](#features) · [The SaaSy Land CLI](#the-saasy-land-cli) · [Technology](#technology) · [Performance](#performance) · [Licensing](#licensing)

**Developers:** [Develop with real services](#develop-with-real-services) · [Configuration and integrations](#configuration-and-integrations) · [Project structure and conventions](#project-structure-and-conventions) · [Commands](#commands) · [Tests and CI](#tests-and-ci) · [Database and deployment](#database-and-deployment) · [Localization and content](#localization-and-content) · [Landing page videos](#landing-page-videos) · [Contributing](#contributing)

## What's inside

| Area                        | What you get                                                                                                                                                                                                                                                                                                           |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Accounts**                | Email and password, GitHub and Google sign-in, TOTP two-factor authentication with backup codes, device sessions, a breached-password check and account deletion confirmed by email. [More](#accounts-and-authentication)                                                                                              |
| **Payments and licences**   | Polar checkout for the three checkout tiers at regional prices, upgrades for the difference, licence keys with machine limits, invoices, the EU withdrawal function and the licence API the CLI calls. [More](#billing-and-licences)                                                                                   |
| **Admin console**           | **Overview**: Dashboard, Analytics · **Catalog**: Products, Discount codes · **Sales**: Orders · **Content**: Courses, Newsletter, Blog · **Administration**: User management, Settings. Admin and editor roles, an audit log and a command palette. [More](#admin-console)                                            |
| **Customer workspace**      | The licence key with the CLI commands to copy, orders, subscriptions and invoices, the Polar customer portal, course progress and the account's security settings. [More](#customer-workspace)                                                                                                                         |
| **Content**                 | Fumadocs docs with a static search index, an MDX blog with RSS feeds, author pages and a visual editor in the admin, video courses streamed as HLS, a double opt-in newsletter, and a changelog entry for every pull request. [More](#documentation-and-blog)                                                          |
| **Quality**                 | 100% code coverage, every user and admin flow listed with the Playwright test that performs it or the reason it has none, axe and visual tests, Chromium and WebKit on every pull request, lint rules for the conventions, SonarSource's recommended rules and an `AGENTS.md` for coding agents. [More](#tests-and-ci) |
| **Languages and SEO**       | 9 languages with localized paths, prerendered public pages, sitemaps with `hreflang` alternates, structured data and a social card for every page. [More](#localization-and-content)                                                                                                                                   |
| **Compliance and security** | On saasyland.com: no advertising trackers and no third-party analytics, no tracking or advertising cookies, withdrawal online from any page, a nonce-based Content Security Policy with HSTS, and a published vulnerability disclosure policy. [More](#privacy-compliance-and-security)                                |

## Screenshots

Taken from the local test build, with fictional customers, orders and licences.

### Features page

Every feature of the site and of the projects the CLI writes, grouped by what it does, each labelled with where it lives.

<details>
<summary>Details</summary>

![The features page: the heading "Every feature, and where it lives.", a legend for the site and the CLI, and the first group of features](.github/assets/features-page.webp)

</details>

### Customer workspace

Where a customer copies the licence key and the CLI commands, finds orders and invoices, and manages the account.

<details>
<summary>Details</summary>

**Overview,** `/app`

![The workspace overview of a customer with a Complete licence, its quick start and its paid order](.github/assets/workspace-overview.webp)

**Licence,** `/app/license`

![The licence page with the key, its machine limit and the activated machine](.github/assets/workspace-license.webp)

**Billing,** `/app/billing`

![The billing page with the orders, their invoices and the link to the Polar customer portal](.github/assets/workspace-billing.webp)

**Settings,** `/app/settings`

![The settings page with its sections and the account's name and email address](.github/assets/workspace-settings.webp)

</details>

### Admin console

The dashboard, the users, an order's page with **Refund**, the courses and the blog editor.

<details>
<summary>Details</summary>

**Dashboard,** `/admin`

![The admin dashboard with its period tabs, its figures beside the period before and the revenue chart](.github/assets/admin-dashboard.webp)

**Dashboard charts,** further down `/admin`

![The revenue and new users charts, each with the period before drawn as a dashed line](.github/assets/admin-dashboard-charts.webp)

**Users,** `/admin/users/all`

![The users grid with search, filters, roles and statuses](.github/assets/admin-users.webp)

**An order,** opened from `/admin/orders`

![An order's page with Polar's live payment and the Refund dialog](.github/assets/admin-order-refund.webp)

**Courses,** `/admin/courses`

![The courses list](.github/assets/admin-courses.webp)

**Blog editor,** opened from `/admin/blog`

![A blog post open in the visual editor](.github/assets/admin-blog-editor.webp)

</details>

### Docs and blog

A docs page with its sidebar and table of contents, and the blog with its featured posts.

<details>
<summary>Details</summary>

**Docs,** the installation page under `/docs`

![A docs page with the sidebar, the article and its table of contents](.github/assets/docs-page.webp)

**Blog,** `/blog`

![The blog index with the featured posts and the finder](.github/assets/blog.webp)

</details>

## Quick start

You need **Bun 1.5.0**, matching `packageManager`, and **Node.js 26.15.1 or newer** ([prerequisites](#prerequisites)). The committed test environment runs the whole application locally with local D1, KV and R2 storage, test accounts, a sample course at `/courses`, and intercepted provider requests, so no account with Cloudflare, Polar or Resend is needed:

```sh
bun install --frozen-lockfile
bun run db:reset:test
bun run build:test
bun run start:test
```

Open <http://127.0.0.1:3000>. Sign in with any account below; each uses the password `WorkerTestPassword123!` from [`e2e/data/accounts.ts`](e2e/data/accounts.ts), and the licensed accounts, their licences and the paid orders behind them come from [`e2e/data/licenses.ts`](e2e/data/licenses.ts).

| Role                             | Email                   | Workspace |
| -------------------------------- | ----------------------- | --------- |
| Admin                            | `admin@example.test`    | `/admin`  |
| Customer                         | `customer@example.test` | `/app`    |
| Customer with a Core licence     | `licensed@example.test` | `/app`    |
| Customer with a Complete licence | `learner@example.test`  | `/app`    |

`admin@example.test` uses two-factor authentication, which the admin console requires of staff: add the key `KRSXG5CTMVRXEZLUKRSXG5CTMVRXEZLU` (`TEST_TWO_FACTOR_SECRET` in [`e2e/data/accounts.ts`](e2e/data/accounts.ts)) to an authenticator app and enter the code it shows when the sign-in asks for one.

<details>
<summary>Details</summary>

This serves a built test application; rebuild it to see source changes. It uses dummy values from [`.env.test`](.env.test), the `test` mode of [`cloudflare.config.ts`](cloudflare.config.ts), and isolated state under `.cloudflare/test-state`. Provider interception is intended for local verification, not for validating real OAuth, email delivery, or payments. Keep this test configuration local.

The install lifecycle configures Vite+ and runs `bun run typegen`, which generates the Worker declarations in `.cloudflare/types/index.d.ts`, the class-name tables and the repository facts, so `bun run check` passes right after the install. If you install with `--ignore-scripts`, run `bun run typegen` afterward; every `vp dev` and `vp build` also regenerates the Worker declarations.

</details>

To work against Cloudflare, Polar, Resend and the OAuth providers with hot reload, see [Develop with real services](#develop-with-real-services).

## Features

### Public website

The landing page, pricing, legal pages and marketing copy, prerendered during builds. See [Landing page](content/docs/features/landing-page.en-US.mdx).

<details>
<summary>Details</summary>

- The landing page is rendered from a section registry in the order one content file gives, `content/pages/landing.json`, with real products built on SaaSy Land in place of testimonials, linked once their sites are live (`LANDING.PRODUCT_CASES`).
- A **What’s in the box** section groups the features by outcome and labels each one as part of this site’s code, of what the CLI generates today, or both, and links to `/features`, which lists every feature with a line on what it does and a link to its docs page; both read one list, `FEATURE_CATALOGUE` in `src/modules/_core/constants/feature-catalogue.ts`. Under the strip of the site’s own stack, another row prints what the CLI generates today from `TEMPLATE_SUPPORT` and the frameworks on the roadmap.
- A small open-source link above the hero's headline and the free option's repository button each show the repository's GitHub star count.
- The pricing cards list what each tier includes today and what is arriving (`PRICING.TIER_FEATURES`), with the recommended tier marked, the button under the price on a phone, prices read from Polar and written into each page by the Worker, whole-dollar regional prices beside a regional pricing label behind an offer above the cards that stays in view while they scroll past, and the facts a buyer checks before paying (Merchant of Record, VAT invoice, tax, refund, beta); the Core price, lifetime updates and refund period sit under the hero's buttons.
- Each tier is described to search engines as a `Product` whose `Offer` carries its price from Polar.
- A page for each search that leads to the product: `/tanstack-start` (the CLI's command, the folders its default answers write, what each module does, what the CLI generates today from `@saasyland/stack` and a dated comparison with supastarter, MakerKit and TanStarter) and `/open-source` (what this MIT source includes, what the paid CLI adds and what the licence covers).
- Localized legal pages, responsive layouts, theme support, and reduced-motion presentations.
- Every count about this repository on the landing page, like every file path and command it cites, is measured from the repository before every build ([`src/lib/build/generate-repository-facts.ts`](src/lib/build/generate-repository-facts.ts)); a scheduled task reads the GitHub star count from GitHub's API every hour and keeps it in KV, and the course block counts the lessons in D1 when the page is viewed.

</details>

### Documentation and blog

Docs and a blog in MDX in every language, with a static search index, RSS feeds, author pages and a visual post editor in the admin, and every docs page also as Markdown for coding agents, listed in llms.txt and joined in llms-full.txt. See [Blog](content/docs/features/blog.en-US.mdx) and [Search and social previews](content/docs/features/seo.en-US.mdx).

<details>
<summary>Details</summary>

- **Static indexes.** Every build turns the docs and the blog into static indexes per language, and the search into a static index the browser searches, so moving through the docs or the blog and searching the docs never reach the Worker, which holds no docs or blog content; a navigation that does take longer shows the skeleton of its page, beside the docs sidebar when it moves between docs pages.
- **Preloading.** After a visitor's first interaction with a page, once it has loaded and the browser is idle, the site header loads its pages, the docs among them, so a click on **Docs** usually waits for nothing, while a crawler, which never interacts with a page, loads none of them.
- **Sitemaps and feeds.** Every build writes `/sitemap-pages.xml` with `hreflang` alternates and each page's `lastmod`, an RSS feed of the blog in every language, a social card for every prerendered page, the favicon, the touch icon and the web app manifest. The Worker writes `/sitemap.xml`, the index of the site's sitemaps, with the day each one last changed.
- **Publishing.** Published content is maintained in Git, and `/admin/blog` lists the published posts with the languages each one is written in and its publication and update dates, read from the build's blog indexes. `/admin/blog/<slug>` edits a post in every language in a visual editor, MDXEditor, which loads on that route only, saves the draft on the post's own branch and publishes it as a pull request with its changelog entry, through a GitHub App whose setup is in [GitHub App](content/docs/integrations/github-app.en-US.mdx).

**Layout, the blog finder, dates, sharing and authors**

- On wider screens the docs sit in the same frame as every other page, with a sidebar and a table of contents that line up with the site header and leave the article between them a comfortable line length; the header keeps its width, its place and its bottom line on every page, also while a client navigation changes the page; on a phone the docs keep the site header and one docs bar, and every docs page ends with the site footer.
- The blog index leads with the featured posts, chosen in one data file, then the latest and the recently updated posts, and lets readers search, filter by topic and sort every post from a finder that stays in reach, a side panel with an index of every post on wide screens and a bar under the header with a filters sheet on phones, loading more in place or through archive pages that search engines and readers without JavaScript can follow.
- On wide screens every post lists the others beside it, the table of contents of a post or a docs page marks the section being read with a line that follows the scroll, and the landing page shows a featured post and the latest ones.
- A blog post shows the day it was first published and, once its facts or substance change, the day it was updated, and gives both to its structured data.
- A blog post can be shared by copying its link, through the system share sheet, or on X, LinkedIn, Bluesky, Hacker News, Reddit or by email, all without a third-party script.
- Post covers and author photos come in several widths, so each screen loads the smallest copy that is sharp at the size it draws.
- A post ends with a box that introduces its author and links the author's page, which lists every post by that author and describes the author to search engines as a `Person`, and with related posts.

</details>

### Accounts and authentication

Email and password, GitHub and Google sign-in, two-factor authentication, device sessions and a breached-password check, built on Better Auth. See [Authentication](content/docs/features/authentication.en-US.mdx).

<details>
<summary>Details</summary>

- Email/password registration whose emailed link confirms the address, signs the account in and carries the buyer on to the checkout of the tier they picked, so nobody holds a session on an address whose inbox they do not read.
- GitHub and Google sign-in with a **Last used** badge, and password recovery that keeps the address and the return path.
- TOTP set up from a QR code, with backup codes to copy, download and replace, and session management that names each device's browser, system and country.
- Changing or setting a password signs out every other device and emails the account.
- Passwords have a minimum length and no composition rules, and new ones are checked against known data breaches (Have I Been Pwned).
- Better Auth's own endpoints enforce the same password, name, email and image rules as the forms, and verification and password-reset emails are limited per recipient.

</details>

### Customer workspace

Where customers buy, copy their licence key and CLI commands, see their orders and invoices, and manage their account: `/app`, `/app/license`, `/app/billing` and `/app/settings`. See [Customer workspace](content/docs/features/customer-app.en-US.mdx).

<details>
<summary>Details</summary>

- **Buying.** Accounts without a licence see the landing page's tier cards with regional prices and the course lessons a purchase unlocks (counted from D1). A tier picked on the landing page carries through sign-up, whose page sums up the order: the tier, its price, the steps to the licence and the refund window.
- **After payment.** The workspace, without a reload, waits for the licence to activate with the tier just bought, so an upgrade is thanked for the higher tier only once it applies, celebrates (without motion for visitors who prefer less), and lists the steps to a first project: copy the key, activate it and generate a project, each with a copy button, ticked as the licence server records the activation and the first template download.
- **Licence.** Licence owners see their key and the CLI commands that activate it, generate a project, show and free a machine, each to copy, and a link to upgrade to each higher tier for the difference, which keeps their key and raises its machine limit.
- **Support.** Complete and Agency owners see on the overview, and in the purchase confirmation, how to reach priority support, answered within one business day, and Agency owners how to book their architecture call, each by email to the support address.
- **Billing.** `/app/billing` lists the account's subscriptions with their price, status and renewal date and its orders with their invoice number, amount, refund and status, downloads a paid order's invoice, asking Polar to generate it first when it has not yet, and opens the Polar customer portal, once the address is confirmed, to manage payment methods, invoices and subscriptions.
- **Getting around.** ⌘K or Ctrl+K searches the workspace's pages, the courses the account can open, with the course in progress first, and the settings sections, and copies the licence key once the account has one; `?` lists the keyboard shortcuts, and on a phone the overview, the courses, the licence and billing sit in a bar under the page that works before the scripts load.
- **Settings.** In `/app/settings` a customer picks the time zone that every date in the workspace is shown in, changes the email address, changes or sets the password, turns two-factor authentication on and off, connects and disconnects GitHub and Google, signs out other devices, sees what the account's role allows, and deletes the account.

**The checkout, the licence card and settings**

- A tier button opens Polar's checkout straight away over the page, in their language where Polar translates it, in the site's theme and with their email filled in; closing it unpaid leaves them where they were, focus back on the button, and a browser that cannot show it goes to Polar's checkout page, with a back button.
- The line under the buttons says that Polar asks for the consent to immediate supply on the payment page, when the refund ends and, in a language Polar does not translate, that the payment page opens in English.
- The licence page fetches a key that is still being issued and shows its machine limit the moment it arrives. Until the address is confirmed, the key's place on the card and in the steps names the address the confirmation link went to; a refunded or revoked licence says so without the key or commands and offers a new licence or support.
- The sidebar links to the courses with the lessons the customer has finished.
- A new email address is confirmed from the old address, then verified at the new one. GitHub and Google connect and disconnect without ever losing the last way to sign in. The account is deleted after the password and a link emailed to the address, with what is deleted and what is kept, such as an active licence and the payment records, spelled out first.

</details>

### Billing and licences

Polar checkout at regional prices, upgrades for the difference, licence keys with machine limits and the EU withdrawal function, with Polar as the merchant of record. See [Licences](content/docs/features/licences.en-US.mdx) and [Payments](content/docs/features/payments.en-US.mdx).

<details>
<summary>Details</summary>

- **Checkout.** Authenticated Polar checkout for the Core, Complete, and Agency tiers at whole-dollar regional (PPP) prices sent as the checkout's own price, and upgrades to a higher tier that charge the higher tier's price less what the customer has paid, counted from the D1 copies of their licence orders, and keep the licence key, returning the buyer to the workspace in their language.
- **One licence per account.** Checkout is refused while a licence of the same or a higher tier is active, and Polar's checkout endpoint is reachable only through that server-side check.
- **Consent.** The buyer consents to immediate supply and acknowledges losing the right of withdrawal once, by ticking Polar's required checkbox on the payment page, which the site leaves empty and Polar will not take a payment without; the buyer's language is stored on the order, and `polar:verify` checks that checkout localization is on and that tax is location-based.
- **Webhooks.** Webhook handling for purchases records the consent from the order's checkout field and emails the buyer a branded purchase confirmation in their language. Webhooks also handle full refunds (a partial refund keeps the licence) and licence-key benefits, and copy each Polar order and subscription into D1 at Polar's latest version.
- **Withdrawal.** The EU withdrawal function (Article 11a of the Consumer Rights Directive) is a public page at `/withdrawal`, linked as Withdraw from contract here in the footer, the legal pages and the purchase confirmation, and a card on `/app/license` that fills in the account's details; see [Withdrawal function](content/docs/features/licences.en-US.mdx#withdrawal-function).
- Requires configured provider products and credentials.

**Emails, refunds, unmatched orders and withdrawals**

- The purchase confirmation repeats the consent (or, without it, the statutory right of withdrawal), the refund deadline and its conditions, and how to start: the licence page, the activate and init commands, the CLI guide and, for a tier with course access, the courses.
- A full refund marks the licence refunded and a revoked benefit marks it revoked, and either emails the buyer once, in their language, that the licence has ended; a benefit Polar revoked after a payment dispute the seller won keeps the licence and gets its key back.
- A paid licence order whose customer matches no account emails the site's contact address an alert with the order, the buyer and a link to the order in Polar, and the admin dashboard lists every paid licence order that has no licence until it is recovered: link the Polar customer to the account and redeliver the order's webhook events, as the [Licences guide](content/docs/features/licences.en-US.mdx#orders-that-match-no-account) describes.
- The withdrawal function stores every withdrawal statement in D1 with the refund terms at that moment, emails the buyer an acknowledgement of receipt with its content, date and time in their language, notifies the site's contact address and lists the statements on the admin's user profile, while a refund stays the admin's decision, made on the order's page.

</details>

### CLI licence API

The API that the `saasyland` CLI calls under `/api/cli/v1` to read a licence, to activate, check and release machines and to download the template bundle of a release. See the [CLI licence API guide](content/docs/features/cli-licence-api.en-US.mdx).

<details>
<summary>Details</summary>

- It is built on the `@saasyland/stack/api` contract, which the CLI imports too.
- The key is checked against D1, and machines are Polar activations identified by an HMAC of the machine ID; activating again from the same machine reuses its slot.
- Bundles come from a private R2 bucket through short-lived signed URLs.
- Requests are rate-limited per IP address and per licence key.
- The licence records its first activation and its first template download, so a refund request can be checked against what the CLI received.

</details>

### Admin console

A console on real data only: the dashboard, users, orders, products, discount codes, courses, the newsletter and the blog, with admin and editor roles, an audit log and a command palette. See the [Admin dashboard guide](content/docs/features/admin-dashboard.en-US.mdx).

<details>
<summary>Details</summary>

Every admin screen reads real data through permission-checked server functions: from D1; from Polar for the product catalogue, the discount codes, the customers and an order's live payment; and from the build's blog indexes for the blog list. A screen whose data has no source yet is not built.

The console lives at `/admin`. The sidebar collapses to its icons, each dashboard figure links to the page it counts, ⌘K or Ctrl+K opens a command palette with recent items, quick actions, every page and a permission-checked server search of users, orders, courses and lessons, and `?` lists the keyboard shortcuts.

- **Dashboard.** Figures for a period you pick, each compared with the period before it, full-width revenue and new-user charts, recent staff activity, the newest users, course progress, the licences of each tier and the paid licence orders that have no licence. Every figure is read from D1 behind the permission it needs, and a member of staff sees only the figures and panels their role may open; an empty database shows empty states, never sample figures. See the [Admin dashboard guide](content/docs/features/admin-dashboard.en-US.mdx).
- **Users and security.** A user grid searched and filtered by role, status, verification, 2FA, time zone and dates on the server, a profile page per user, invitations by email with a role, and an audit log at `/admin/users/audit-log`. See the [Users admin guide](content/docs/features/users-admin.en-US.mdx).
- **Orders.** `/admin/orders` lists the D1 copies of Polar's orders, and each order's page adds Polar's live payment and payment disputes, and refunds all or part of the order in Polar. See the [Orders and customers guide](content/docs/features/orders.en-US.mdx).
- **Analytics.** `/admin/analytics` shows the page views and visits of the last week or month, the top pages, sources and countries, the sign-up and checkout funnel from visits to generated projects, buyer retention by month, and subscription churn and refunds. Page views count the pages a browser loads from the Worker, opened from another site or loaded directly (a first page, a reload or a new tab), not the pages reached through a link inside the site; retention and churn come from D1, and the traffic sections need the `CLOUDFLARE_ANALYTICS_TOKEN` secret. See the [Analytics guide](content/docs/features/analytics.en-US.mdx).
- **Blog.** `/admin/blog` lists the published posts, and `/admin/blog/<slug>` edits a post in every language and publishes it as a pull request through a GitHub App. See [Blog](content/docs/features/blog.en-US.mdx).
- **Products and discount codes.** `/admin/products` lists, creates, edits, archives and restores the products of the Polar organisation, and `/admin/discounts` lists, creates and deletes its discount codes. See the [Products guide](content/docs/features/products.en-US.mdx).
- **Roles.** The built-in application roles are `admin`, `editor` and `customer`; new accounts receive `customer`. See [Roles and permissions](content/docs/guides/roles-and-permissions.en-US.mdx).

**The dashboard's figures**

Net revenue, paid orders, new users, new users who started a course and new newsletter subscribers, each over the last 7 days, 30 days or 90 days in UTC and against the same number of days before them; revenue per currency from the D1 copies of Polar's orders, refunds subtracted, and new users per day, with the period before drawn as a dashed line; the latest entries of the audit log; the newest accounts; progress per course; the licences of each tier, active, revoked and refunded; and the paid licence orders that have no licence.

**Users, invitations, the audit log, customers and settings**

- The users grid adds a user, and the profile page per user covers renaming, role changes, password reset, ban/unban with confirmation, deletion, impersonation with a banner to stop it, and revoking a user's sessions.
- Admins invite people by email with a role and see, search, filter, resend, and revoke the open invitations in a grid.
- The audit log records every ban, unban, role change, impersonation started and stopped and account deletion, however it was requested, plus every refund, newsletter send and licence action made on the site, each with the account that made it, and lists them in a grid filtered on the server.
- The profile also shows the user's licence: tier, status, machine limit, the machines the key has activated in Polar with their label, system and activation time, purchase time, consent to immediate delivery, first activation, first template download, first paid lesson opened with its title, and whether a refund is still possible; and the account's orders with what it paid after refunds per currency.
- A Customers tab lists every Polar customer, searched and filtered by verification, order count and dates on the server, with their account, sign-up date, email verification, order count, what they paid after refunds per currency, their last order, and the machines their licence uses against its limit, read from Polar with a short timeout and a notice when Polar cannot be reached.
- The admin's settings have the customer's tabs (profile, preferences, security, sessions, connected accounts and account), and an admin who may manage settings also gets a business tab, which saves the business profile (name, support email, postal address and a logo scaled in the browser and served from R2).

**Orders**

- `/admin/orders` shows each order's account, product, total in the order's currency, refunds, discount, billing country and status, searched and filtered by status, product, discount, billing country and period on the server, and says when no order exists yet.
- `bun run orders:backfill:<environment>` copies the discount and billing country of orders mirrored before they were kept. `bun run orders:backfill-amounts:<environment>` does the same for the subtotal, net amount and refunded tax that the upgrade price adds up, and writes them only with `--apply`; every refund the site shows, and the revenue after refunds, count the refunded tax too.
- Each order's page adds Polar's live payment: subtotal, discount and its code, tax, refunds, billing name and country, and the invoice, and keeps the copy with a notice when Polar cannot be reached, and lists the payment disputes Polar records on the order.
- While Polar has something left to refund, the order's page offers **Refund**: the amount starts at what is left, without the tax Polar adds to it, with a reason and an optional note, and once Polar reports a licence order fully refunded, its licence is marked refunded.

**Products, discount codes and categories**

- `/admin/products` lists every product of the Polar organisation, read from Polar on each visit, with its prices, billing period, licence-key activation limit, status and a link to it in the Polar dashboard, beside its sales and revenue per currency from the D1 copies of the orders.
- A new product gets one one-time price in the store currency; recurring prices, other currencies, benefits such as licence keys and images are set in the Polar dashboard, and the licence tiers keep their status and cannot be archived from the admin.
- `/admin/discounts` lists the organisation's discount codes with what each takes off, its uses and its end. A code applies to a product whose checkout accepts codes. The licence checkout accepts them only at the tier's full price, not at a regional or an upgrade price.
- The D1 `product` and `category` tables keep their schemas and permission-checked use cases, but no screen reads or writes them.

**What an editor may do**

An editor edits the courses, their lessons and videos, writes and sends the newsletter, reads the blog list and edits posts in the blog editor, and cannot open the users, the audit log, the orders, the products or the discount codes: the console's menus, palette and dashboard show an editor only what the role may open, and every other admin page and server function refuses it. The settings show an editor their own account, without the business tab.

</details>

### Courses and videos

Video courses with free, account-only and paid lessons, edited in the admin in every language and streamed as adaptive HLS. See the [Courses guide](content/docs/features/courses.en-US.mdx) and the [Videos guide](content/docs/features/videos.en-US.mdx).

<details>
<summary>Details</summary>

A public catalogue at `/courses` with course and lesson pages backed by D1 (`course`, `chapter`, `lesson`, `lesson_attachment`, and `lesson_progress`).

- **Access.** Each lesson is a free preview, free with an account, or paid (an active Complete or Agency licence); the server functions enforce access and record the first paid lesson a licence opens as the first use of the purchase, and staff (admins and editors) can watch every lesson.
- **Editing.** The admin at `/admin/courses` is the single place to edit all of it, in every locale, with a lesson editor for the text, key moments, video and materials.
- **Import and export.** It exports courses to a JSON file and imports one after a dry run that lists what will change, matching courses and lessons by slug, so a second import of the same file changes nothing; `content/courses/saasy-land-courses.json` is the site's curriculum in every locale, ready to import.
- **Video.** Each lesson's recording is dropped into its lesson editor and uploaded to a private R2 bucket in parts through the Worker, resuming where it stopped, then encoded to adaptive HLS and streamed through signed, expiring `/media/` links.
- **Search.** Search engines find the catalogue, every published course and every lesson a signed-out visitor may watch in `/sitemap-courses.xml`, which the Worker writes from D1 with each page's last change as `lastmod`.

**Course content, pages and the editor**

- Courses carry a level, an icon, a cover the admin uploads (cropped to 16:9 in the browser, stored in R2 at four widths and served from `/media/covers/` with a year-long immutable cache, with the icon on a teal glow for a course without one), outcomes and prerequisites; chapters a summary; lessons a description, key moments and materials (files in R2 and links), whose downloads are signed only for viewers who may open the lesson.
- A video lesson without a video is listed as being recorded and does not play until its recording is encoded; a text lesson has no video by design and is read; a published course whose lessons are all being recorded says so and offers no start link.
- The player resumes where the viewer stopped and saves progress.
- In the lesson editor the recording is dropped, uploaded in parts with its progress, encoded and previewed, replaced or deleted; each form has one language control that lists every locale with its translation state and switches all its fields at once, and an all-languages panel fills a field in every locale side by side.
- The catalogue leads with each course's cover; the course page shows the curriculum as an accordion beside a sticky panel with the course's state, its call to action and what it includes; the lesson page puts the player first with the course contents beside it, key moments that seek, a transcript from the captions and the materials.
- The landing page lists the published courses from D1 at view time, each with its first lessons open, locked or being recorded, and plays a tour of the course pages.
- The course page describes the course as a `Course`, with a breadcrumb through the catalogue, in structured data and shares its cover as its link preview, a lesson open to visitors names the catalogue and its course in its breadcrumb, and a lesson behind an account or a licence stays out of search results.

**The video pipeline**

- `bun run video:encode:<environment>` encodes the uploads to adaptive HLS with FFmpeg on a machine that has it and puts each on its lesson, and `bun run video:publish:preview` or `bun run video:publish:production` encodes a local file.
- Videos stream through signed, expiring `/media/` links with the Workers cache and range requests, one video can play in several lessons, and one no lesson uses can be deleted from the lesson editor.

</details>

### Newsletter

Double opt-in subscription with localized email delivery, limited per recipient. See the [Newsletter guide](content/docs/features/newsletter.en-US.mdx).

<details>
<summary>Details</summary>

- The confirmation and unsubscribe links open a page that acts only when the visitor presses its button.
- The admin lists and exports the subscribers, writes an issue in every language with a preview and sends it to the confirmed subscribers through Resend in batches that a retry or a repeated click never sends again, each email with its own unsubscribe link and one-click `List-Unsubscribe` headers.
- A signed-in customer turns it on and off in the workspace settings, at once and without a confirmation email for an address the account has confirmed.

</details>

### Affiliates

Referral links tracked by Affonso, loaded only on visits that carry a referral parameter. See the [Affiliate programme guide](content/docs/features/affiliates.en-US.mdx).

<details>
<summary>Details</summary>

- Checkout passes the referral to Polar as order metadata, so commissions follow Polar's own order and refund records.
- `/affiliates` publishes the terms.
- Until `AFFONSO.PROGRAM` in `src/integrations/affonso/affonso.constants.ts` opens the programme, no visit loads Affonso's script and the page asks partners to write in instead of linking the partner portal Affonso hosts; once it is open, tracking also needs the `AFFONSO_PROGRAM_ID` variable, which the production Worker sets.

</details>

### Privacy, compliance and security

What saasyland.com does for privacy, consumer law and security today. See [Security](content/docs/features/security.en-US.mdx) and [Legal pages](content/docs/features/legal-pages.en-US.mdx).

<details>
<summary>Details</summary>

- No advertising trackers and no third-party analytics on saasyland.com, and no tracking or advertising cookies.
- The site's own Worker counts the pages it serves and the checkouts it starts in Cloudflare Workers Analytics Engine, without cookies, IP addresses, user agents or identifiers, so it counts visits, not visitors; the browser runs no counting script and sends nothing for a page reached through a link inside the site.
- Fonts, images and videos are served from the site's own domain; no Google Fonts.
- Withdraw online from any page with "Withdraw from contract here", and get an emailed acknowledgement with the date and time.
- The checkout asks for express consent to immediate supply and the purchase email confirms it.
- A full refund within 14 days if you have not generated a project or opened a paid lesson.
- EU prices include VAT; Polar, the merchant of record, issues the receipt and VAT invoice.
- Customers delete their account themselves, confirmed by email, see and sign out their active sessions, and unlink Google or GitHub.
- The newsletter uses double opt-in and one-click unsubscribe.
- Two-factor authentication, asked for at every sign-in; turning it on signs out every other device. New passwords are checked against known breaches without sending the password (k-anonymity); sign-in tokens from Google and GitHub are encrypted at rest.
- Strict security headers: a nonce-based Content Security Policy, HSTS, and no framing by other sites.
- A published vulnerability disclosure policy ([`.github/SECURITY.md`](.github/SECURITY.md)) and `/.well-known/security.txt`.
- axe checks every kind of public page against the WCAG 2.0, 2.1 and 2.2 A and AA rules, in the light and dark themes, on every pull request.
- Terms, privacy and refund pages in 9 languages.

</details>

### Not built yet

The admin has no screens for pricing models, organizations and teams, the landing page, or defining roles yet: prices are set in Polar; the [roadmap](content/docs/project/roadmap.en-US.mdx) lists them in build order.

## The SaaSy Land CLI

The paid CLI writes a new project in the stack you choose, with its own tests, coverage gate, CI workflow and `AGENTS.md`. It is maintained separately and is not part of this repository; customers activate their licence and generate their projects with it as the [CLI guide](content/docs/cli/index.en-US.mdx) describes, and its [release notes](content/docs/cli/releases.en-US.mdx) and the [roadmap](content/docs/project/roadmap.en-US.mdx) say what it does today and what is arriving. [The TanStack Start page](https://saasyland.com/tanstack-start?utm_source=github&utm_medium=readme&utm_campaign=cli-section) shows the command, the project its default answers write and how it compares with supastarter, MakerKit and TanStarter.

|                | This repository                                                                                                             | The SaaSy Land CLI                                                                                                                                                                                                         |
| -------------- | --------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| What it is     | The source of saasyland.com: the marketing site, docs and blog, the customer workspace and the admin console                | A command-line tool that writes a new project in the stack you choose                                                                                                                                                      |
| Licence        | MIT ([`LICENSE`](LICENSE), scoped in [Licensing](#licensing)), except the editorial content and artwork; free to start from | Proprietary, under the [SaaSy Land Commercial Licence](https://saasyland.com/licence); needs a purchase and a licence key                                                                                                  |
| Stack          | React with TanStack Start on Cloudflare Workers                                                                             | Today React with TanStack Start, on Cloudflare Workers or on your own server with Docker, as one app or split into a web app and a Hono API; the other stacks are on the [roadmap](content/docs/project/roadmap.en-US.mdx) |
| What you get   | This website's code, to fork and adapt                                                                                      | A project with its own tests, coverage gate, CI workflow and `AGENTS.md`; the generated application needs no licence key at runtime                                                                                        |
| Where it lives | Here                                                                                                                        | A separate, private repository, installed from npm; see [the CLI](#the-saasy-land-cli)                                                                                                                                     |

What its templates generate today, from `TEMPLATE_SUPPORT` in `@saasyland/stack/cli`. Each answer is a flag of `init`, which the [configurator](https://saasyland.com/#cli) on the landing page builds from your choices:

| Question       | Generated today           | Not generated yet                                                                        |
| -------------- | ------------------------- | ---------------------------------------------------------------------------------------- |
| UI library     | React                     | Angular, Vue, Svelte, Solid                                                              |
| Framework      | TanStack Start            | Next.js, React Router, Analog, Angular SSR, Nuxt, SvelteKit, SolidStart                  |
| Architecture   | Monolith, Split API       | Microservices                                                                            |
| Deployment     | Cloudflare, Self-hosted   | Vercel                                                                                   |
| API            | Hono                      | Elysia                                                                                   |
| Runtime        | Node                      | Bun, Deno                                                                                |
| Database       | SQLite                    | Postgres                                                                                 |
| Provider       | Cloudflare D1, Local file | Neon, Supabase, Your own, Turso                                                          |
| ORM            | Drizzle, Prisma           | —                                                                                        |
| Tenancy        | Single tenant             | Multi-tenant                                                                             |
| Authentication | Better Auth, None         | —                                                                                        |
| Email          | Resend, Plunk             | None                                                                                     |
| Billing        | Polar, Stripe, None       | PayPal                                                                                   |
| Content        | MDX blog and docs         | None                                                                                     |
| Features       | Realtime                  | Store with sample products, Subscription course, Visual page builder, Visual post editor |

Not generated together yet: Self-hosted with Prisma.

The website associates purchases and issued keys with authenticated customers, exposes activation management and serves the [CLI licence API](#cli-licence-api) through which the CLI activates machines and downloads the templates of its release.

## Technology

| Responsibility                   | Implementation                                                                                                                                                                                                                                                                                                                                                                               |
| -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Application and routing          | React 19, TypeScript, TanStack Start and Router                                                                                                                                                                                                                                                                                                                                              |
| Toolchain                        | Bun, Vite+, formatting, linting, and type checking configured in `vite.config.ts`                                                                                                                                                                                                                                                                                                            |
| Hosting and storage              | Cloudflare Workers, D1 (SQLite), KV, R2, and static assets, configured in `cloudflare.config.ts` and managed with Cloudflare's `cf` CLI                                                                                                                                                                                                                                                      |
| Database access                  | Drizzle ORM and checked-in SQLite migrations                                                                                                                                                                                                                                                                                                                                                 |
| Authentication and authorization | Better Auth with module-level permissions and server-function middleware                                                                                                                                                                                                                                                                                                                     |
| Data and forms                   | TanStack Query, Form, and Table; Zod validation                                                                                                                                                                                                                                                                                                                                              |
| CLI contract                     | `@saasyland/stack`: the CLI's questions, rules and flags, which the landing page's configurator asks, the UI library first, disabling with an hourglass each option the templates do not generate yet; `@saasyland/stack/cli`: its template support, exit codes, variables and credentials store; `@saasyland/stack/api`: the routes, schemas, errors and rate limits of the CLI licence API |
| UI                               | Tailwind CSS 4, shadcn-styled components with React Aria, Motion, and locally served fonts                                                                                                                                                                                                                                                                                                   |
| Localization and content         | `use-intl`, ICU messages compiled at build time, Fumadocs, and MDX                                                                                                                                                                                                                                                                                                                           |
| External services                | Resend for email; Polar for checkout, billing, discount codes and licence keys; Affonso for affiliate referrals; Have I Been Pwned for breached passwords; GitHub's API for the repository's star count and, through a GitHub App, the blog editor's commits and pull requests                                                                                                               |
| Video                            | FFmpeg encoding to HLS (CMAF) on the publisher's machine; Video.js 10 playback                                                                                                                                                                                                                                                                                                               |
| Verification                     | Vite+/Vitest, Testing Library, jsdom, and Playwright with axe-core accessibility scans                                                                                                                                                                                                                                                                                                       |

<details>
<summary>Details</summary>

[`package.json`](package.json) and [`bun.lock`](bun.lock) define the application toolchain. The separate [Remotion project](remotion/README.md) uses its own npm lockfile. Check them for security advisories with `bun audit` at the root and `npm audit` inside `remotion/`; GitHub reads the npm lockfile but not `bun.lock`, so Dependabot alerts miss the application's transitive packages. Bun installs with its isolated linker, set in [`bunfig.toml`](bunfig.toml), so every package, the application included, imports only the packages it declares.

CI runs `bun run deps:audit`, which fails on any advisory that has no exception, in development tools too, and `bun run deps:sbom`, which writes the CycloneDX SBOM of the production dependencies and uploads it as the `sbom` artifact of every run. `bun run deps:age` refuses a release that a change adds to `bun.lock`, or to a script that runs a tool with `bunx`, before it is old enough for `minimumReleaseAge` in `bunfig.toml`, unless it is the first to fix an advisory of the version it replaces; `bun run deps:audit fix` installs such a fix. An `overrides` entry lifts a vulnerable package only until a release of its parent allows the fix, as the [dependency conventions](content/docs/conventions/dependencies.en-US.mdx#security-advisories) explain.

</details>

## Performance

PageSpeed Insights results for `https://saasyland.com/`, measured on 2 December 2026 with Lighthouse 13.6.0.

**Mobile** (emulated Moto G Power, Slow 4G throttling)

![PageSpeed Insights mobile scores: Performance 100, Accessibility 100, Best Practices 100, SEO 100, Agentic Browsing 3/3](.github/assets/pagespeed/mobile.png)

**Desktop**

![PageSpeed Insights desktop scores: Performance 100, Accessibility 100, Best Practices 100, SEO 100, Agentic Browsing 3/3](.github/assets/pagespeed/desktop.png)

| Metric                   | Mobile | Desktop |
| ------------------------ | ------ | ------- |
| First Contentful Paint   | 1.2 s  | 0.3 s   |
| Largest Contentful Paint | 1.2 s  | 0.4 s   |
| Total Blocking Time      | 40 ms  | 50 ms   |
| Cumulative Layout Shift  | 0      | 0       |
| Speed Index              | 1.9 s  | 0.8 s   |

These are lab results. PageSpeed Insights runs on shared hardware, so scores vary between runs; compare several runs before judging a change. [Run the analysis](https://pagespeed.web.dev/analysis?url=https%3A%2F%2Fsaasyland.com%2F) for current results.

<details>
<summary>Details</summary>

The following decisions produce these results. Review them before changing the related code:

- **Prerendering and script hints.** Public pages are prerendered. Every page, prerendered or rendered for each request, carries one `modulepreload` hint, for its own entry script at low priority: [`DocumentHead`](src/presentation/components/custom/document/document-head.tsx) drops the dependency hints TanStack Start emits, so the stylesheet and fonts load first. The script policy keeps that order: the Worker only adds each response's nonce to the entry script and its hint.
- **Early Hints.** The Worker's `Link` header names only the locale's fonts, whose file names stay the same across deploys. Cloudflare replays a page's last `Link` header as `103 Early Hints`, also after a deploy, so a hinted stylesheet, which Vite names after its content, would point at a deleted file. In the zone's Speed settings Early Hints stays on and Speed Brain is off, because Cloudflare refuses its prefetches of pages that run the Worker; see [Cloudflare Workers](content/docs/integrations/cloudflare-workers.en-US.mdx).
- **Preloading after the first interaction.** After a visitor's first interaction with a page, once it has loaded and the browser is idle, the site header preloads the code and data of its pages through TanStack Router, so a click on **Pricing**, **Courses**, **Blog**, **Docs** or **Sign in** waits neither for a new Worker isolate nor for its server functions. It preloads nothing with data saver on, nor for a crawler, which never interacts with a page, and other links keep preloading on hover; see [Performance](content/docs/conventions/performance/index.en-US.mdx).
- **Hydration.** Providers whose value changes after hydration, such as the [theme](src/providers/theme-provider.tsx) and [Motion](src/providers/motion-provider.tsx) providers, wrap only their consumers and never a route `<Outlet />`. A change above a route's Suspense boundary forces that route to hydrate synchronously in one long task, or to render on the client and shift the layout.
- **Static text files.** `/robots.txt` and `/llms.txt` are static files, which Cloudflare serves without running the Worker. Lighthouse fails the SEO and Agentic Browsing audits for these files when the requests time out.
- **Missing files after a deploy.** A deploy takes a few seconds to reach every Cloudflare location, so a browser can ask for a new script at a location that does not have it yet. [`src/integrations/cloudflare-workers/workers.app-response.ts`](src/integrations/cloudflare-workers/workers.app-response.ts) answers a missing file under `/_build/` or `/fonts/` with `Cache-Control: no-store`, so no browser keeps that answer, and a page whose entry script or stylesheet failed to load fetches it again past the browser's cache and loads once more ([`src/lib/browser/missing-file-recovery.ts`](src/lib/browser/missing-file-recovery.ts)).
- **One Worker entry, with nothing imported on demand.** [`src/server.ts`](src/server.ts) passes each request to [`src/integrations/cloudflare-workers/workers.app-response.ts`](src/integrations/cloudflare-workers/workers.app-response.ts), which serves prerendered pages from static assets and lets TanStack Start render the other ones. Each module is imported at the top of its file, because loading them only when a request needs them was no faster when measured on Cloudflare's runtime. [`src/lib/build/verify-build.ts`](src/lib/build/verify-build.ts) keeps the start small: it fails the build when the code that the entry loads goes over its limit or holds Drizzle or the Resend SDK; see [Performance](content/docs/conventions/performance/worker.en-US.mdx).
- **A small deployed Worker.** The deployed Worker leaves out what only prerendering needs: [`src/lib/build/deployed-worker.vite.ts`](src/lib/build/deployed-worker.vite.ts) rebuilds it after prerendering without the compiled docs pages, changelog pages and blog posts and without the landing and legal page translations, which keeps the upload well below Cloudflare's Worker size limit. Both Worker builds load each locale's messages from one module that [`src/integrations/use-intl/i18n.vite.ts`](src/integrations/use-intl/i18n.vite.ts) builds, so the messages take one file per locale rather than one per namespace. [`src/lib/build/verify-build.ts`](src/lib/build/verify-build.ts) fails the build when the deployed Worker holds one of those pages or goes over the file and size limits in [`src/modules/_core/constants/performance.ts`](src/modules/_core/constants/performance.ts), which protect each isolate's memory: a new isolate loads the source of every module, whether it runs it or not. The docs, the blog and the docs search read indexes that [`src/integrations/fumadocs/fumadocs.indexes.vite.ts`](src/integrations/fumadocs/fumadocs.indexes.vite.ts) builds into static assets, so they never wait for a Worker isolate; see [Performance](content/docs/conventions/performance/worker.en-US.mdx#the-worker-holds-no-docs-or-blog-content).
- **Compiled messages.** [`src/integrations/use-intl/i18n.vite.ts`](src/integrations/use-intl/i18n.vite.ts) compiles every message file at build time and points `use-intl` at its format-only build, so site pages load no ICU parser for their messages. The home page and the blog still load it, to compile the text of a post; see [Performance](content/docs/conventions/performance/entry-script.en-US.mdx#messages-arrive-compiled).

</details>

## Develop with real services

### Prerequisites

- **Bun 1.5.0**, matching `packageManager`; CI reads the version from it.
- **Node.js 26.15.1 or newer**, the version in [`.nvmrc`](.nvmrc): `nvm use` and CI read it, and `engines` in `package.json` requires it. 26.15.1 is the newest December 2026 release of the Node 26 LTS line and includes its security fixes. Node is also needed by the SQLite test harness and by Cloudflare's `cf` CLI, which the scripts run as `vp exec cf`.
- A Cloudflare account and provider credentials for development against real services. The isolated preview and automated tests do not require those accounts.
- **Docker**, for `bun run test:visual`, and **FFmpeg**, for encoding lesson videos; neither is needed for the rest.

### Run the development server

The development server supports hot reload at <http://localhost:3000>. Its `DB`, `CACHE`, `MEDIA`, and `BUNDLES` bindings are **local**, under `.cloudflare/state`, and its `ANALYTICS` binding drops the page views it is sent: development never reads or writes the preview or production data, and it needs no Cloudflare login. Local, preview, and production each have their own D1 database. While it runs, the Local Explorer at <http://localhost:3000/cdn-cgi/local/explorer> shows the local D1, KV, and R2 data.

<details>
<summary>Details</summary>

1. Copy the environment template and generate a secret:

   ```sh
   cp .env.example .env.development
   openssl rand -base64 48
   ```

2. Set the generated value as `AUTH_SECRET` in `.env.development`, then fill in the [integration settings](#configuration-and-integrations). Use `POLAR_SERVER=sandbox` for development. Optionally set `LOCAL_ADMIN_PASSWORD`, the password of the local admin; without it the seed uses a default that it prints and the [Database guide](content/docs/tooling/database.en-US.mdx#the-local-seed) lists.
3. Seed the local database, then start the server. Both commands apply pending migrations to the local database first, so a new clone or a pulled migration needs no extra step:

   ```sh
   bun run db:seed:local
   bun run dev
   ```

4. Sign in as `admin@saasyland.test` and open `/admin/courses`. `bun run db:studio:local` opens the same data in Drizzle Studio.

The seed creates that admin, imports the course curriculum from `content/courses/saasy-land-courses.json` with the same code as the admin's **Import**, uploads the covers in `content/courses/covers/` to the local bucket, and adds the licences, the order without a licence, and the CLI template bundle of the test seed. Run it again at any time; it changes only what differs.

Email/password signup requires a functioning Resend configuration, because a new account signs in only through the link in its confirmation email. GitHub/Google sign-in and checkout require their respective provider configuration. Use the [isolated preview](#quick-start) when you only need to inspect the UI without those services.

On preview and production, the first admin is created with `bun run admin:grant:preview <email>` or `bun run admin:grant:production <email>`; see [The first admin](#the-first-admin).

</details>

## Configuration and integrations

### Environment files

Use `.env.development`, `.env.preview`, and `.env.production` for their corresponding environments. These files are ignored by Git; [`.env.example`](.env.example) lists the configuration keys. `.env.test` contains committed dummy values for isolated tests.

<details>
<summary>Details</summary>

Server integrations read secrets through `env` from `cloudflare:workers`, typed from [`cloudflare.config.ts`](cloudflare.config.ts). Do not give private credentials a `VITE_` prefix, which makes values available to browser code. The dev server and `bun run start` read the declared secrets from `.env`, `.env.local`, `.env.<mode>`, and `.env.<mode>.local`. Deployment scripts upload only the secrets that `cloudflare.config.ts` declares with `bindings.secret()` for the mode, read from the matching environment file.

| Variables                                                                       | Purpose                                                                                                                                                                                                                                                                                                                                                                                                 |
| ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `AUTH_SECRET`                                                                   | Long random secret used by Better Auth. Generate a separate value for each deployment environment.                                                                                                                                                                                                                                                                                                      |
| `AUTH_GITHUB_CLIENT_ID`, `AUTH_GITHUB_CLIENT_SECRET`                            | The client for GitHub sign-in, created by the `auth:setup` scripts. Also used to read the repository's star count from GitHub's API.                                                                                                                                                                                                                                                                    |
| `AUTH_GOOGLE_CLIENT_ID`, `AUTH_GOOGLE_CLIENT_SECRET`                            | The client for Google sign-in, checked and saved by the `auth:setup` scripts.                                                                                                                                                                                                                                                                                                                           |
| `RESEND_API_KEY`, `RESEND_EMAIL_FROM`                                           | Email API credentials and the sender accepted by your Resend account.                                                                                                                                                                                                                                                                                                                                   |
| `POLAR_SERVER`                                                                  | Polar environment: `sandbox` for development and preview, `production` for live billing. `polar:verify` refuses any other pairing.                                                                                                                                                                                                                                                                      |
| `POLAR_ACCESS_TOKEN`, `POLAR_ORGANIZATION_ID`                                   | Polar API access and the organization used for licence keys and orders.                                                                                                                                                                                                                                                                                                                                 |
| `POLAR_WEBHOOK_SECRET`                                                          | Secret used to verify Polar webhook deliveries.                                                                                                                                                                                                                                                                                                                                                         |
| `POLAR_PRODUCT_ID_CORE`, `POLAR_PRODUCT_ID_COMPLETE`, `POLAR_PRODUCT_ID_AGENCY` | Product IDs mapped to the three checkout tiers. Use IDs from the selected Polar environment.                                                                                                                                                                                                                                                                                                            |
| `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_DATABASE_ID`, `CLOUDFLARE_ACCESS_TOKEN`    | Credentials for Drizzle Studio and introspection over the D1 HTTP API, which Drizzle Kit reads from `.env.preview` or `.env.production` (`DRIZZLE.D1_HTTP_VARIABLES` in `drizzle.constants.ts`). Application queries use the `DB` binding instead. Only `CLOUDFLARE_ACCOUNT_ID` is also a Worker secret: the analytics screen sends it to Analytics Engine's SQL API with `CLOUDFLARE_ANALYTICS_TOKEN`. |
| `AFFONSO_PROGRAM_ID`                                                            | Optional Worker variable (`bindings.text()` in `cloudflare.config.ts`), set only for the mode that takes real payments. The public Affonso program ID that affiliate referral tracking needs; tracking runs only while `AFFONSO.PROGRAM` in `src/integrations/affonso/affonso.constants.ts` says the programme is open.                                                                                 |
| `GITHUB_APP_ID`, `GITHUB_APP_INSTALLATION_ID`, `GITHUB_APP_PRIVATE_KEY`         | The GitHub App the blog editor commits through; only `test` requires them, and a deployed Worker without them shows the blog editor's setup notice instead of failing. See [GitHub App](content/docs/integrations/github-app.en-US.mdx).                                                                                                                                                                |

The development, preview, and production modes declare **every key above except `CLOUDFLARE_DATABASE_ID`, `CLOUDFLARE_ACCESS_TOKEN`, `AFFONSO_PROGRAM_ID`, and the `GITHUB_APP_` keys** with `bindings.secret()`. [`.env.example`](.env.example) lists those secrets and the Drizzle Kit credentials of `DRIZZLE.D1_HTTP_VARIABLES`, and [`src/integrations/cloudflare-workers/__test__/workers.config.test.ts`](src/integrations/cloudflare-workers/__test__/workers.config.test.ts) fails when the file and the declarations differ. `test` also declares `CLOUDFLARE_ANALYTICS_TOKEN` and the `GITHUB_APP_` keys, with dummy values in `.env.test`. `AFFONSO_PROGRAM_ID` is public, so it is a plain Worker variable (`bindings.text()`), not a secret; `production` sets SaaSy Land's programme ID and `test` a dummy ID for the browser tests. Supply the declared secrets for the selected mode; [`cloudflare.config.ts`](cloudflare.config.ts) is the authoritative list, and the [environment reference](content/docs/reference/environment.en-US.mdx) prints it with the modes that declare each one.

</details>

### Domains and branding

The public URL is configured in source: [`src/presentation/branding/index.ts`](src/presentation/branding/index.ts) defines `APP_DOMAIN` and derives `APP_URL` as `https://${APP_DOMAIN}`, together with the contact addresses, the GitHub organisation and repository URLs and the Instagram profile, which the footer links and the home page's structured data lists. No environment variable sets it, so changing an environment file does not change the canonical URL. Rebuild after changing branding or deployment configuration.

<details>
<summary>Details</summary>

**The files to change when adapting the application to your own domain**

| Location                                                                                                                   | What to configure                                                                                                                                                                                                                                                                                                                                                                                                                          |
| -------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [`src/presentation/branding/index.ts`](src/presentation/branding/index.ts)                                                 | Application name, canonical domain, preview host (`APP_PREVIEW_DOMAIN`), contact addresses, GitHub identity and Instagram profile (`APP_INSTAGRAM_URL`).                                                                                                                                                                                                                                                                                   |
| [`src/modules/_core/constants/environment.ts`](src/modules/_core/constants/environment.ts)                                 | `ENVIRONMENT.DEPLOYED_HOSTS`, the preview and production hosts read from `APP_PREVIEW_DOMAIN` and `APP_DOMAIN`, and the one place the code names them by environment; `ENVIRONMENT.PREVIEW.WORKER`, the preview Worker's name, and `ENVIRONMENT.PREVIEW.ALIAS_HOST_PATTERN`, the `workers.dev` hosts of its pull request versions.                                                                                                         |
| [`cloudflare.config.ts`](cloudflare.config.ts)                                                                             | One Worker configuration per mode (`development`, `test`, `preview`, `production`): its D1 database, KV namespace, and R2 buckets, its Worker name from `APP_SLUG` or `ENVIRONMENT.PREVIEW.WORKER`, and its custom domain from `ENVIRONMENT.DEPLOYED_HOSTS`.                                                                                                                                                                               |
| [`src/modules/_core/constants/pricing.ts`](src/modules/_core/constants/pricing.ts)                                         | The copy of Polar's tier prices that locked lessons, the structured data of courses and the Markdown files of the docs print (`PRICING.TIER_PRICES`), tier features available now or arriving (`PRICING.TIER_FEATURES`), the support reply time and architecture call length the copy prints (`PRICING.TIER_SUPPORT`), and the consulting rate (`PRICING.CONSULTING_HOURLY_RATE`); `polar:verify` checks that Polar holds the same prices. |
| [`src/modules/_core/constants/landing.ts`](src/modules/_core/constants/landing.ts)                                         | The real products on the landing page (`LANDING.PRODUCT_CASES`). The course platforms' hosts, build counts, the status of Complete's access to each and the status of Agency's team seats are `COURSE_PLATFORMS` in [`course-platforms.ts`](src/modules/_core/constants/course-platforms.ts).                                                                                                                                              |
| [`src/modules/newsletter-issue/newsletter-issue.constants.ts`](src/modules/newsletter-issue/newsletter-issue.constants.ts) | Whether the build log is sent (`NEWSLETTER_ISSUE.SENDING`), which the footer, the confirmation page and email and the empty course catalogue read.                                                                                                                                                                                                                                                                                         |
| [`src/presentation/styles/`](src/presentation/styles)                                                                      | Theme, typography and fonts, and the class lists and table column widths that components share.                                                                                                                                                                                                                                                                                                                                            |

The branding names the preview host, `APP_PREVIEW_DOMAIN` (`preview.<APP_DOMAIN>`), and the production host, `APP_DOMAIN`, and `ENVIRONMENT.DEPLOYED_HOSTS` maps the `preview` and `production` environments to them. `requestHostsForMode` reads it for the hosts Better Auth and newsletter links accept in each mode, and the deployment scripts' live check requests it, so change `APP_PREVIEW_DOMAIN` when your preview host has another name. `cloudflare.config.ts` takes each deployed mode's custom domain from `ENVIRONMENT.DEPLOYED_HOSTS`, and [`src/integrations/cloudflare-workers/__test__/workers.config.test.ts`](src/integrations/cloudflare-workers/__test__/workers.config.test.ts) fails when they differ; the environment URLs in [`deploy-reusable.yml`](.github/workflows/deploy-reusable.yml) are typed, and [`src/__test__/workflows.test.ts`](src/__test__/workflows.test.ts) fails when they differ from `ENVIRONMENT.DEPLOYED_HOSTS`.

</details>

### Provider setup

The OAuth callbacks, Resend, and the Polar products, webhook and settings that `polar:verify` compares with the code.

<details>
<summary>Details</summary>

- Register the site at GitHub and Google with `bun run auth:setup:local`, `auth:setup:preview` and `auth:setup:production`, as [Set up sign-in providers](content/docs/guides/sign-in-providers.en-US.mdx) describes. [Services to set up](content/docs/getting-started/services.en-US.mdx) lists every other account and key outside the code.
- Configure Resend credentials and the sender address before testing verification, password recovery, newsletter delivery, or purchase confirmations. Templates live in [`src/presentation/emails/`](src/presentation/emails).
- Set up Polar as the [Polar setup guide](content/docs/getting-started/polar-setup.en-US.mdx) describes: separate sandbox and production organisations, an organisation token with the listed scopes, one one-time product per tier at the price the site shows, equal to `PRICING.TIER_PRICES`, with one licence-key benefit limited by `LICENSE.ACTIVATION_LIMITS` ([`license.constants.ts`](src/modules/license/license.constants.ts)), never expiring and without a usage limit, the required consent checkbox `withdrawal_consent` on every product with the label in `WITHDRAWAL.CONSENT_FIELD` ([`withdrawal.constants.ts`](src/modules/withdrawal/withdrawal.constants.ts)), the organisation's default tax behaviour set to location-based, and one percentage discount per regional band with its countries in the `regional_pricing_countries` metadata key.
- Create one Polar webhook per deployed host at `https://<your-host>/api/auth/polar/webhooks`, in the raw format, signed with `POLAR_WEBHOOK_SECRET` and subscribed to exactly `POLAR_EVENTS` from [`src/integrations/polar/polar.verify.ts`](src/integrations/polar/polar.verify.ts), the events of every handler in `POLAR_EVENT_HANDLERS`; today these are the licence's `LICENSE.WEBHOOK_EVENTS`, the order and subscription events copied into D1 (`ORDER.WEBHOOK_EVENTS` and `SUBSCRIPTION.WEBHOOK_EVENTS`) and the product and discount events that refresh the price snapshot in KV. The licence [handlers](src/modules/license/license.webhooks.ts) process paid orders and upgrades, full refunds (a partial refund keeps the licence, a refunded upgrade returns the earlier tier), and licence-benefit creation and revocation.
- Run `bun run polar:verify:<environment>` after every change in Polar. It reads the Polar keys from `.env.<environment>`, sends only GET requests, and fails with one line per difference between Polar and the code.

</details>

## Project structure and conventions

Where each kind of code lives, and the conventions every change follows.

<details>
<summary>Details</summary>

```text
content/
  blog/                          Localized MDX posts
  changelog/                     One changelog entry per pull request and locale, dated from the Git history
  courses/                       The course curriculum in every locale and its covers, imported by the seed and the admin
  docs/                          Localized MDX documentation and navigation metadata
  pages/                         landing.json: the landing page's sections in their order
messages/{locale}/               JSON catalogues split into dotted namespaces
e2e/                             Playwright specs, the journey suite, and the seeded test accounts, video, and course
scripts/                         Commands a person runs (seed, database, dependencies, deploy checks, video, README media, merge queue), each imported only by its own test
remotion/                        Video authoring source and isolated npm toolchain
src/
  routes/                        TanStack file routes, loaders, guards, and HTTP handlers
  routes.ts                      ROUTES: every path and the paths kept out of prerendering, with no import so every runtime loads it
  client.ts                     Browser entry: hydrates the page
  router.ts                     Per-request QueryClient and SSR integration
  server.ts                      Cloudflare Worker entry: answers every request, sets the security headers and runs the Cron tasks
  start.ts                       TanStack Start instance: the middleware of every request, such as the same-origin check of server functions
  integrations/{vendor}/         Everything about one vendor: configuration, constants, utils and adapters ({prefix}.{concern}.ts, e.g. auth.server.ts)
  integrations/cloudflare-workers/  What the Worker runs: its response to a request, page rewrites, security headers and Cron tasks
  modules/{table}/               One folder per database table: schema, zod, constants, types, use-cases/*.ts
  modules/_core/                 What belongs to no table and no vendor: constants in constants/, types in types/, Zod schemas in zod/, the functions over them in utils/
  presentation/
    assets/motion/               Published landing-page videos and posters, one folder per locale
    branding/                    Application identity and canonical URL
    components/shadcn/           UI primitives (React Aria)
    components/custom/           Only folders of components: one for each part of the site (auth/, courses/, landing-page/), one for each kind of shared component (page/, navigation/, feedback/), and admin/ and app/ with a folder for each page; social-cards/ holds the cards Takumi renders at build time
    emails/                      Email templates (markup and message namespace only)
    styles/                      Theme, typography and fonts, plus the class lists (classes/) and table column widths (column-sizes/) that components share
  providers/                     Application-wide React providers
  hooks/                         React hooks, one folder for each part of the site or for what they work with (browser/, data-grid/, forms/, intl/)
  lib/{topic}/                   Everything else, in one folder per topic: blog/, forms/ or http/ for the live site, build/, checks/ or deploy/ for its tooling; no topic mixes the two, no file lies loose and none exports a constant
  lib/testing/                   Test Worker, mocks, RPC helpers, and render helpers
  types/                         Type declarations that no import brings: what the router, the tables and use-intl register, the virtual modules, browser APIs and import.meta.env
```

Application documentation lives in [`content/docs/`](content/docs), including the [architecture guides](content/docs/architecture) and the [conventions](content/docs/conventions/index.en-US.mdx), the coding standard every change follows. Coding agents start from [`AGENTS.md`](AGENTS.md).

</details>

### Conventions

The rules every change follows, in short; the [conventions](content/docs/conventions/index.en-US.mdx) are the full standard.

<details>
<summary>Details</summary>

- **Routes coordinate loading and rendering.** Business operations live in table modules and export native TanStack `createServerFn` functions with query or mutation options. Components consume those options; database and provider clients stay behind server boundaries.
- **A route file only composes its page.** It defines the `<Name>Page` or `<Name>Layout` component, names its texts in `staticData`, awaits the data of its first flush in its loader and streams the rest into the page's skeletons, and takes its title and description from `head: pageHead`.
- **One source for each type.** A type comes from the table: `Course["select"]` from the Drizzle schema, the input of an operation from the module's Zod schema, and a component's props from either. Each module has one types file, one Zod file and one constants file, and each of them exports one thing named after the file ([Modules](content/docs/conventions/modules.en-US.mdx#one-source-from-the-table-to-the-screen)). A vendor's folder has the same files, and what belongs to neither a table nor a vendor is in `src/modules/_core/` ([where each goes](content/docs/conventions/files-and-naming.en-US.mdx#constants-types-and-schemas)).
- **One component per file.** Widgets, dialogs, forms, and table columns live in their own files under `presentation/components/custom`, and read their own translations and data instead of receiving labels as props.
- **Code asks for what is there.** No condition compares a value with `null` or `undefined`, no item is read by its place in a list, and no list is searched again inside a loop; optional text is asked for directly (`if (user.image)`), and an import inside a function needs a measured reason ([Code style](content/docs/conventions/code-style.en-US.mdx#procedural-code)).
- **Forms** follow the shadcn TanStack Form pattern with the module's Zod schema, show a field's error only once the visitor leaves it or tries to submit (`isFieldInvalid`, `validateOnBlur` and `submitForm` in `src/integrations/tanstack-form/`), and keep the submit button enabled, moving focus to the first invalid field on a failed submit.
- **Tables** use the `DataGrid`, with a columns hook in an `{entity}-columns.tsx` file that declares each column's filter, default visibility and pinning.
- **Email templates** contain markup only and read their texts with `useTranslations`; `sendEmail` loads the messages and renders the template.
- **Validate inputs at the server boundary** and authorize protected functions themselves, in addition to page guards.
- **Query and mutation keys** are readonly tuples owned by the feature's `*.constants.ts`; include inputs that change the result in the query key. Reuse exported options for cache access, and invalidate only the data a mutation changes.
- **Failures** are values: `attempt`, `attemptAsync` and `attemptExpected` in `src/lib/errors/result.ts` return a `Result` whose type names what can go wrong, everything else rises to one boundary per entry point, and `logger.error` writes every log entry in one format ([Errors and results](content/docs/conventions/errors.en-US.mdx)).
- **Domain values** such as statuses, kinds, tiers, roles and provider IDs are named once in a constant object (`PRODUCT.STATUS`, `LICENSE.TIER`, `AUTH.PROVIDER`) in the owning module's or integration's `*.constants.ts`, whose constants stand in alphabetical order, and code, tests and e2e data import it instead of repeating the string.
- **Dates, amounts and numbers** go through one hook, `useFormat` in [`src/hooks/intl/use-format.ts`](src/hooks/intl/use-format.ts), over the browser's `Intl` and the named formats of `I18N.FORMATS`.

</details>

### Authentication and authorization

Better Auth's configuration, roles, permissions and page guards live in [`src/integrations/better-auth/`](src/integrations/better-auth), and every protected server function authorizes itself.

<details>
<summary>Details</summary>

Authentication entry points are in [`src/integrations/better-auth/`](src/integrations/better-auth):

| File                 | Responsibility                                                                                                                                                                                                                             |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `auth.server.ts`     | Better Auth, providers, every plugin in `plugins`, the auth emails, which the verification, account and user modules send, and allowed hosts.                                                                                              |
| `auth.access.ts`     | Roles, every permission statement (`APP_STATEMENTS`), and permission checks.                                                                                                                                                               |
| `auth.hooks.ts`      | Input policy run before Better Auth's own endpoints: the password, name, email and image rules.                                                                                                                                            |
| `auth.routes.ts`     | Sign-in, console and per-permission page guards, the return path after sign-in, and role-based redirects.                                                                                                                                  |
| `auth.middleware.ts` | Server-function authorization and rate limiting, which turn a Better Auth API error into an `AppError` with the same code and run the error handling of `src/lib/http/with-request.ts`, and the client address Better Auth's limiter uses. |
| `auth.session.ts`    | Request-scoped session lookup, the session cookie check and the clearing of cached user data; the session query lives in the session module.                                                                                               |

**Sessions, rate limits and email links**

- Authorization shares a fresh session lookup within one HTTP request; a new request checks session storage again.
- Route guards let a navigation through on a session the browser checked within the last minute (`SESSION.STALE_TIME_MS`) and check it again once it is older, or as soon as a server function answers `UNAUTHORIZED` or `FORBIDDEN`, so a console click waits for no session request.
- Sign-in and sign-out remove the previous user's cached data, and so do route guards when the authenticated user changes; public queries (`meta: { public: true }`), such as translations, stay cached.
- Rate limiting uses atomic D1 operations, writes nothing for a request it refuses and rejects requests when its storage is unavailable. Expired counters are removed in a bounded batch once per counted request; there is no scheduled cleanup Worker.
- Every email a visitor can trigger, from the address confirmation and the password reset link to the account deletion link, the newsletter confirmation, the withdrawal acknowledgement and the invitation, is also limited to three of each kind per hour for each address, keyed by a SHA-256 of the address. An invitation over the limit is refused, and any other request, the resend and reset requests included, gets its usual answer without the email, so the answer never shows whether an address has an account. The resend and reset forms count their own requests and tell the visitor when they can try again.
- Email-verification links enter `/auth/verify-email` and redirect to Better Auth's native endpoint; an expired or used link comes back to a page that names its address and leads with a new link.
- No sign-up opens a session before its address is confirmed. A sign-up for an address whose account is still unconfirmed starts the registration over by Better Auth's rule for accounts whose address nobody has proven: the earlier password, GitHub and Google links, two-factor secret and sessions are removed and the new name and password take their place, so whoever registered the address first cannot sign in. An unconfirmed staff account that an admin created is left alone.
- Newsletter confirmation and unsubscribe links open a page that only loads its messages; the action runs when the visitor presses the button, so link scanners cannot confirm or unsubscribe. Success replaces the token URL with a result notice; a failure shows an error and keeps the token for retry.

</details>

### Security headers and scripts

[`src/server.ts`](src/server.ts) sets baseline security headers on every Worker response, defined once as `SECURITY.HEADERS` and `SECURITY.HTTPS_HEADERS` in [`src/modules/_core/constants/security.ts`](src/modules/_core/constants/security.ts), which replace any value already on the response. Static files that bypass the Worker get the same headers from the `/*` rule of `_headers`, which [`src/lib/build/generate-seo-files.ts`](src/lib/build/generate-seo-files.ts) writes into the build output from those constants (`STATIC_HEADERS` in [`src/modules/_core/constants/static-headers.ts`](src/modules/_core/constants/static-headers.ts)).

<details>
<summary>Details</summary>

**The headers, the script policy and the checkout token**

- A Content Security Policy that sets `base-uri`, `frame-ancestors` and `object-src` to `'none'`, and on HTML pages also a nonce for scripts and a `frame-src` that allows only Polar's checkout origin for `POLAR_SERVER`, `Cross-Origin-Opener-Policy`, `Permissions-Policy`, `Referrer-Policy`, `X-Content-Type-Options`, `X-Frame-Options: DENY`, and HSTS on HTTPS responses. The landing preview under `/preview` is the one exception, which the site itself may frame.
- Every page runs only the scripts it was served with, under a strict policy with `'strict-dynamic'`: every HTML response gets a nonce of its own in its header, which TanStack Start puts on the scripts of a page it renders and an `HTMLRewriter` puts on the scripts of a prerendered page, so Cloudflare can give it to the scripts it injects at the edge. Each spec of the browser suite fails when a page reports a violation.
- Polar's checkout page appends a `customer_session_token`, which opens the buyer's Polar customer portal, to the success URL. `/app`, where checkouts return, and `/app/license` keep only the search params they declare (`onlyDeclaredSearch` in [`src/lib/http/search-params.ts`](src/lib/http/search-params.ts)), so the server redirects to the same address without the token before the sign-in guard or the page reads it, and the token never reaches the address bar, a sign-in `redirect` or a verification email.

</details>

## Commands

Run the commands from the root [package scripts](package.json); the Remotion commands run inside `remotion/`. Use `bun run test` to invoke the configured Vite+ test runner. Running `bun test` directly does not use this test setup.

| Command                 | Purpose                                                                                                                                                                                                                                                                                                                                                                                       |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `bun run dev`           | Generate content/class-name tables, apply pending local migrations, and start development with local bindings.                                                                                                                                                                                                                                                                                |
| `bun run check`         | Generate class-name tables; check for comments, localization, docs and blog content, German and Polish glossary terms, the flow inventory, the agent skills and instructions, formatting, lint with SonarSource's recommended rules, and types.                                                                                                                                               |
| `bun run test`          | Run node, integration, and component test projects.                                                                                                                                                                                                                                                                                                                                           |
| `bun run test:coverage` | Run tests with the configured coverage gate and reports.                                                                                                                                                                                                                                                                                                                                      |
| `bun run test:e2e:pr`   | Run the browser suite in Chromium, as the Chromium check of pull request CI does.                                                                                                                                                                                                                                                                                                             |
| `bun run build:test`    | Build the isolated test application; `bun run start:test` serves it.                                                                                                                                                                                                                                                                                                                          |
| `bun run deps:update`   | Update every dependency with a range to its latest release that is at least three days old (`minimumReleaseAge` in `bunfig.toml`), Vite+ through `vp migrate`, every package with a security advisory to its lowest fixed version, however young, the agent skills, and each GitHub Action to the commit of its latest release, together; name the pinned packages that have a newer release. |

`bun run check` runs `generate:cn`, `generate:repository-facts`, `check:comments`, `check:i18n`, `check:content`, `check:docs-references`, `check:docs-anchors`, `check:glossary`, `check:flows`, `check:migrations`, `check:skills`, `check:agent-files`, `check:own-skills`, `check:react`, `vp check` and `check:types`, in that order.

<details>
<summary>Details</summary>

**Every check**

| Command                         | Purpose                                                                                                                                                                                                                                                                                                                                          |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `bun run check:comments`        | Fail on any comment in a TypeScript, JavaScript, CSS, or YAML file except a one-line link to where the reason lives or a pinned action's version tag, also in the files the linter does not read: the declaration files, the Remotion project, the stylesheets and the workflows.                                                                |
| `bun run check:flows`           | Fail when a flow in `e2e/data/<feature>.flows.ts` names a browser test that is gone or skipped, or does not say why it is missing.                                                                                                                                                                                                               |
| `bun run check:migrations`      | Fail when a new migration drops or renames a table or column that the released code still uses.                                                                                                                                                                                                                                                  |
| `bun run check:fix`             | Run the checks with `vp check --fix` over the whole repository, which can rewrite files you did not touch; to fix only your changes, run `bunx vp fmt <files>` and `bunx vp lint --fix <files>`.                                                                                                                                                 |
| `bun run check:skills`          | Fail when a package that an agent skill documents moved without `bun run skills:update`, or when the installed skills or the `.gitignore` files of `.agents/skills` and `.claude/skills` differ from `skills-lock.json`.                                                                                                                         |
| `bun run check:agent-files`     | Fail when `AGENTS.md` passes its word budget or names a skill that neither `skills-lock.json` nor `.agents/skills` holds, or when `CLAUDE.md` does more than import it.                                                                                                                                                                          |
| `bun run check:own-skills`      | Fail when a skill of the repository's own in `.agents/skills` breaks its shape, lacks its link in `.claude/skills` or its docs page in a locale, or, when an agent may start it, is not named in `AGENTS.md`; see [Skills](content/docs/agents/skills/index.en-US.mdx#checks).                                                                   |
| `bun run check:react`           | Fail when [React Doctor](https://www.react.doctor/) finds a mistake in the React code that the linter does not check, such as JSX repeated in several files; see [React Doctor](content/docs/testing/lint-and-format.en-US.mdx#react-doctor).                                                                                                    |
| `bun run check:sonarqube`       | List what [SonarQube Cloud](https://sonarcloud.io/organizations/saasyland/projects) found in `main`, or, with a number after it, what that pull request adds, and fail on any finding; see [SonarQube Cloud](content/docs/testing/lint-and-format.en-US.mdx#sonarqube-cloud).                                                                    |
| `bun run check:types`           | Type-check the application, the scripts, the tests and the browser suite with `tsc --noEmit`, as the last step of `bun run check`; `vp check` type-checks only the files its linter reads.                                                                                                                                                       |
| `bun run check:i18n`            | Validate message parity, scoped translation keys, unrendered keys, ICU formats, forms of address, no-break spaces and the closing punctuation of headings.                                                                                                                                                                                       |
| `bun run check:content`         | Validate the localized docs, blog and changelog content: translated fields, quoted source, links, routes, forms of address, the no-break spaces of the docs and blog, the package before each version in the docs, blog and changelog, the search titles and descriptions of the docs and the comparison posts, and that no blog post runs code. |
| `bun run check:docs-anchors`    | Fail on a link with an anchor in a docs page, blog post, changelog entry, Markdown file or message whose docs page has no heading with that id in the link's locale, with its file and line; see [Links to headings](content/docs/conventions/translations.en-US.mdx#links-to-headings).                                                         |
| `bun run check:docs-references` | Fail on a repository path, a `bun run` script or an UPPER_SNAKE_CASE constant that a docs page, a blog post or a Markdown file names and the branch does not have, with its file and line; see [Names from the repository](content/docs/conventions/translations.en-US.mdx#names-from-the-repository).                                           |
| `bun run check:duplicates`      | Fail when code was copied since the last commit, with both places; run by the pre-commit hook, see [Duplicated code](content/docs/testing/lint-and-format.en-US.mdx#duplicated-code).                                                                                                                                                            |
| `bun run check:glossary`        | Fail on German or Polish copy that uses a term from a never column of its locale's glossary (`src/modules/_core/constants/german-glossary.ts`, `src/modules/_core/constants/polish-glossary.ts`), in any inflected form, with its file, line and the preferred term.                                                                             |
| `bun run check:features`        | Delete the optional features of each scenario in `src/modules/_core/constants/optional-feature.ts`, or of the scenarios named, prune every reference to them, then format, type-check and check the translations of the site that is left; fails on any reference that cannot be pruned, in CI too.                                              |

**Every test, build and video command**

| Command                                                                     | Purpose                                                                                                                                                                |
| --------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `bun run typegen`                                                           | Generate the Worker declarations from `cloudflare.config.ts` into `.cloudflare/types/index.d.ts` (`cf workers types`), the class-name tables and the repository facts. |
| `bun run test:unit` / `bun run test:integration` / `bun run test:component` | Run one test project.                                                                                                                                                  |
| `bun run test:watch` / `bun run test:changed`                               | Watch tests or run tests affected by changes.                                                                                                                          |
| `bun run test:e2e:install`                                                  | Install Chromium/WebKit and their Playwright dependencies.                                                                                                             |
| `bun run test:e2e`                                                          | Run the browser suite in Chromium and WebKit.                                                                                                                          |
| `bun run test:e2e:smoke`                                                    | Run the Chromium smoke suite.                                                                                                                                          |
| `bun run test:visual`                                                       | Compare screenshots of the landing page, a blog post, a docs page and both workspaces with the approved ones, in Chromium inside Playwright's Docker image.            |
| `bun run test:visual:update`                                                | Rewrite the screenshots that no longer match after an intended change to the layout or the copy, to review and commit.                                                 |
| `bun run test:all`                                                          | Run the Vite+ tests followed by Chromium smoke tests.                                                                                                                  |
| `bun run test:e2e:deployed`                                                 | Buy each tier on preview with the Polar sandbox, use the published CLI with each licence, and upgrade Core to Complete for the difference.                             |
| `bun run build` / `bun run build:preview`                                   | Build the preview Worker, prerender public pages, verify the output and write the SEO files.                                                                           |
| `bun run build:production`                                                  | Build and verify the production application.                                                                                                                           |
| `bun run start`                                                             | Serve the most recently built application at `127.0.0.1:3000`.                                                                                                         |
| `bun run covers:backfill:<local\|preview\|production>`                      | Make the course cover widths missing from R2 from each cover's full size with your `cf auth login`, without overwriting a stored object; writes only with `--apply`.   |
| `bun run video:encode:<development\|test\|preview\|production>`             | Encode the recordings uploaded in the lesson editors with FFmpeg, then upload them and put each on its lesson with your `cf auth login`.                               |
| `bun run video:landing:render` / `bun run video:landing:studio [locale]`    | Render the landing page videos and posters in every locale, or the compositions and locales named, with Remotion; or open Remotion Studio in one locale.               |
| `bun run video:publish:preview` / `bun run video:publish:production`        | Encode a recording with FFmpeg, then upload and register it with your `cf auth login`.                                                                                 |

</details>

## Tests and CI

### Test architecture and coverage

Unit and integration tests run in Node; component tests run in jsdom. Tests are colocated in `src/**/__test__/`. The test RPC helper exercises TanStack validation and middleware, and the D1 adapter applies the checked-in SQLite migrations. External providers answer through strict doubles that refuse every request the provider would refuse. See the [testing guide](src/lib/testing/README.md) for fixtures and ownership conventions.

<details>
<summary>Details</summary>

Coverage includes TypeScript application code under `src`, including routes, custom components, providers, and integrations. Exclusions cover tests/fixtures, test infrastructure, the generated router and declaration files, the Fumadocs collection definitions, and shadcn primitives. The configured gate requires **100% statements, branches, functions, and lines** for the included code. This is a test requirement, not a claim that every product workflow is complete. Read measured results in `coverage/index.html` and `coverage/coverage-summary.json`; Playwright does not contribute to this report.

Flow coverage is reported on its own. Each feature lists its user and admin flows in `e2e/data/<feature>.flows.ts`, and `FLOWS` in [`e2e/data/flow-list.ts`](e2e/data/flow-list.ts) imports each of those lists: a flow is covered when it names the Playwright test that performs it end to end and asserts its outcome, missing when the feature exists without such a test, and to build when the feature does not exist yet; the last two say why. `bun run check` runs [`src/lib/checks/check-flows.ts`](src/lib/checks/check-flows.ts), which lists the browser suite and fails when a flow names a test that is gone or skipped, so renaming a test without its flow fails CI. The [Test coverage](content/docs/testing/coverage.en-US.mdx) docs page prints how many flows are covered, every flow with its test, and the gaps.

</details>

### Browser tests

Playwright runs every spec in Chromium and WebKit, with axe accessibility checks, compares screenshots in Chromium, and a journey suite buys each tier on preview.

<details>
<summary>Details</summary>

```sh
bun run test:e2e:install
bun run test:e2e
```

Locally, Playwright recreates the test database with `db:reset:test`, builds the test application, and starts its preview server unless an existing server already answers at the configured URL. `PLAYWRIGHT_BASE_URL` overrides the default `http://127.0.0.1:3000` and is the one place to choose the port. The test build trusts port 3000 and ports 3020 to 3029 (`LOCAL_SERVER.TEST_PORTS` in [`src/modules/_core/constants/local-server.ts`](src/modules/_core/constants/local-server.ts)), and `e2e/playwright.config.ts` refuses any other before it builds. To run the suite beside other worktrees, pick a port in that range on which `lsof -nP -iTCP:3027 -sTCP:LISTEN` prints nothing, and run it there:

```sh
PLAYWRIGHT_BASE_URL=http://127.0.0.1:3027 bun run test:e2e:pr
```

Leave a server you did not start alone and take another port. Outside CI, [`e2e/global-setup.ts`](e2e/global-setup.ts) stops the run before the first test when the server on the port runs from another directory, so Playwright never reuses another worktree's server. See [Running beside other worktrees](content/docs/testing/browser-tests.en-US.mdx#running-beside-other-worktrees).

- **Accessibility.** [`e2e/specs/accessibility.spec.ts`](e2e/specs/accessibility.spec.ts) runs axe-core with the WCAG 2.0, 2.1 and 2.2 A and AA rules and axe's best practices on every kind of public page in the light and dark themes: the pages of the site, the sign-in pages, the course pages, the docs home with the main Conventions pages and at least one page of each other section, and the blog with a post and an author's page. [`e2e/specs/workspaces.spec.ts`](e2e/specs/workspaces.spec.ts) does the same in both workspaces. Both fail on any violation.
- **Visual.** [`e2e/specs/visual-landing.spec.ts`](e2e/specs/visual-landing.spec.ts) and the other `visual-*.spec.ts` specs compare the landing page's sections, header and footer, a blog post's author card and call to action, a docs page, `/admin`, `/admin/settings` and `/app/billing` with the approved screenshots in [`e2e/specs/__screenshots__/`](e2e/specs/__screenshots__), so a heading that wraps differently, an extra card or a moved section fails CI. [`scripts/visual-tests.ts`](scripts/visual-tests.ts) runs the browser in Playwright's Docker image on a laptop and in CI alike, so baselines taken locally match CI; see [Visual tests](content/docs/testing/browser-tests.en-US.mdx#visual-tests).
- **Journey.** `bun run test:e2e:deployed` runs the journey suite in [`e2e/deployed/`](e2e/deployed/), the `deployed` project of the same configuration, against the preview deployment instead, by hand or through the [Journey workflow](.github/workflows/journey.yml): it signs up through Resend's test inbox, buys each tier in the Polar sandbox checkout over the licence page with Stripe's test card, and activates, fills, frees and deactivates machines with the published CLI until a refund ends the licence. A fourth test upgrades Core to Complete for the difference, checks that the key keeps working with Complete's machine limit while the upgrade order's own key is disabled, and refunds the upgrade back to Core. It reads the Polar sandbox token and product IDs and a full-access Resend key from the environment or `.env.preview`. A whole journey that fails on `main` holds new merges until it passes again; see [Journey suite](content/docs/testing/journey-suite.en-US.mdx).

**How the browser suite runs in CI**

`build:test` builds with `--mode test`, for which `cloudflare.config.ts` returns the test Worker: the test Worker entry, local bindings, the dummy secrets of `.env.test`, and the state under `.cloudflare/test-state`; no separate test configuration or `E2E=true` flag is needed.

In CI, one job runs `db:reset:test` and `build:test` and uploads the build with its seeded state, and the suite runs on ten parallel shards inside Playwright's Docker image for the installed version, which carries the browsers and their system packages, so the shards install neither. They start only once the build has finished, so none of them holds a runner while it waits, and download its archive with GitHub's download-artifact action, which checks it against its digest, before Playwright starts the server; a failed build skips every shard. One `Build and E2E (<browser>)` check for each browser, Chromium and WebKit, passes only when its build, every one of its shards and, for Chromium, the visual job pass, and a failed shard's blob report is merged into one HTML report.

</details>

### Workflows

What each GitHub workflow runs, and when.

<details>
<summary>Details</summary>

| Workflow                                                             | Runs on                                                     | What it does                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| -------------------------------------------------------------------- | ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [CI](.github/workflows/ci.yml)                                       | Pull requests, the merge queue                              | Runs checks, coverage, E2E in Chromium and WebKit and an upload of the preview Worker as a new version, which a pull request can open at its own preview URL. The merge queue reuses a pull request's result when the code is exactly the same, and runs everything otherwise. The tests with coverage run on four parallel shards that each upload a Vitest blob report; one `Format, lint, types, i18n, tests` check merges them, enforces the coverage thresholds on the merged result and passes only when `bun run check`, every shard, the merge and every scenario of `bun run check:features` pass. A new commit cancels a pull request's run for the commit it replaces. |
| [Human review](.github/workflows/human-review.yml)                   | Pull requests, the merge queue                              | Fails a pull request that changes a path under human review until a person adds the `human-review-approved` label, and removes the label again when new commits arrive, judging it with the list and the script on `main`, so the pull request cannot change what judges it.                                                                                                                                                                                                                                                                                                                                                                                                      |
| [Issue links](.github/workflows/issue-links.yml)                     | Pull requests, the merge queue                              | Fails a pull request whose branch, title, commits or description do not name the issue that it closes, and says what is missing; see [Issue links](content/docs/conventions/git-workflow.en-US.mdx#issue-links).                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| [Pull request template](.github/workflows/pull-request-template.yml) | Pull requests, the merge queue                              | Fails a pull request while a section of its description, or of the issue it closes, is missing or empty, and names it, judging it with the script on `main`; see [Issues and pull requests](content/docs/conventions/issues-and-pull-requests.en-US.mdx#checks).                                                                                                                                                                                                                                                                                                                                                                                                                  |
| [Issue template](.github/workflows/issue-template.yml)               | New and edited issues, by hand                              | Adds a comment that names what an issue lacks, and the label `incomplete`, and removes both once the issue follows its template.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| [Deploy](.github/workflows/deploy.yml)                               | Pushes to `main`                                            | Deploys each push to `main` to the shared preview and then to production, and tags and releases each successful production deploy on GitHub. It skips the checks for a commit that came through the merge queue and runs them for any other. Its runs queue and never cancel one another.                                                                                                                                                                                                                                                                                                                                                                                         |
| [Preview](.github/workflows/preview.yml)                             | By hand                                                     | Deploys a branch to the shared preview by hand, once its commit has passed the checks `main` requires.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| [E2E (full)](.github/workflows/e2e-full.yml)                         | Nightly, by hand                                            | Runs Chromium and WebKit every night and on manual dispatch, to catch flaky specs and changes from outside the repository, such as a new browser build.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| [Journey](.github/workflows/journey.yml)                             | Nightly, by hand                                            | Runs the journey suite against preview every night and on manual dispatch (`gh workflow run journey.yml -f journey=all`, or `core`, `complete`, `agency` or `upgrade` for one test), with the Polar sandbox and Resend secrets of the GitHub `Preview` environment, and writes each test's result to the job summary. It does not run after each deploy, because preview shares its Resend account with production. While the newest whole journey on `main` has not passed, `bun scripts/enqueue-pr.ts` holds new merges.                                                                                                                                                        |
| [Updates](.github/workflows/updates.yml)                             | Weekly, by hand                                             | Looks for dependency, agent skill and GitHub Actions updates every week and keeps one GitHub issue listing them, which it opens, rewrites and closes; it opens no pull request, so run `bun run deps:update` on a branch.                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| [Nightly failure](.github/workflows/nightly-failure.yml)             | The end of a run of E2E (full), Journey or Updates, by hand | Opens a bug when a scheduled run of one of them fails or reaches its time limit, with the failed jobs and a link to the run, and adds each further failed run to the open bug as a comment; see [Failed scheduled runs](content/docs/testing/ci.en-US.mdx#failed-scheduled-runs).                                                                                                                                                                                                                                                                                                                                                                                                 |
| [Landing video source](.github/workflows/remotion.yml)               | Pull requests and pushes to `main` that touch its sources   | Separately checks and bundles the Remotion project when `remotion/` or a website file it imports changes, directly or through other website files; [`src/__test__/workflows.test.ts`](src/__test__/workflows.test.ts) fails when its trigger paths miss such a file or name a path that none of them matches.                                                                                                                                                                                                                                                                                                                                                                     |

CodeQL, in GitHub's default code scanning setup, scans the JavaScript, TypeScript and the workflows on pushes and pull requests; it has no workflow file in the repository.

Every action from another repository is pinned to the full commit SHA of a release, with the release tag in a comment after it (`uses: <owner>/<repo>@<commit> # <tag>`); [`src/__test__/workflows.test.ts`](src/__test__/workflows.test.ts) fails on a tag, a branch or a missing tag comment, and `bun run deps:update` moves each action to its latest release through [`src/lib/dependencies/github-actions.ts`](src/lib/dependencies/github-actions.ts).

The [deployment workflow](.github/workflows/deploy-reusable.yml) records actual deployment results in GitHub's `Preview` and `Production` environments. Configure its credentials as described in [Automatic GitHub deployments](#automatic-github-deployments) before enabling deployments.

</details>

## Database and deployment

### Provision Cloudflare resources

For a new Cloudflare account, create a preview database, KV namespace, and R2 buckets:

<details>
<summary>Details</summary>

```sh
vp exec cf auth login
vp exec cf d1 create --name saasyland_com_preview
vp exec cf kv namespaces create --title saasyland-preview-cache
vp exec cf r2 buckets create --name saasyland-preview
vp exec cf r2 buckets create --name saasyland-bundles-preview
```

Put the new IDs into the preview entry of `WORKERS.RESOURCES` in [`workers.constants.ts`](src/integrations/cloudflare-workers/workers.constants.ts): the database's as `DATABASE.ID` and the namespace's as `CACHE_ID`. Keep the binding names `DB`, `CACHE`, `MEDIA`, `BUNDLES`, and `ANALYTICS`; the Analytics Engine dataset needs no command, because Cloudflare creates it on the first write. The development and test entries name local resources and need no change. The names in the commands come from `APP_DOMAIN` and `APP_SLUG` in [`src/presentation/branding/index.ts`](src/presentation/branding/index.ts): the database is named after `APP_DOMAIN`, with underscores for its dots and the mode at the end, the bucket and Worker names come from `APP_SLUG` and from `ENVIRONMENT.PREVIEW.WORKER` in [`src/modules/_core/constants/environment.ts`](src/modules/_core/constants/environment.ts), and custom domains from `ENVIRONMENT.DEPLOYED_HOSTS` in the same file.

Create separate production resources with `vp exec cf d1 create --name saasyland_com_production`, `vp exec cf kv namespaces create --title saasyland-cache`, `vp exec cf r2 buckets create --name saasyland`, and `vp exec cf r2 buckets create --name saasyland-bundles`, then put their IDs into the production entry. The `BUNDLES` buckets hold the CLI's template bundles, each with the SHA-256 of its content as its `sha256` custom metadata, which the licence API answers with instead of reading the archive; the CLI repository's release uploads them to both; see [Publishing bundles](content/docs/features/cli-licence-api.en-US.mdx#publishing-bundles). [`src/integrations/cloudflare-workers/__test__/workers.config.test.ts`](src/integrations/cloudflare-workers/__test__/workers.config.test.ts), part of every test run, fails when a mode lacks a binding, when preview or production leaves a resource unnamed, when production shares its database, namespace, or bucket with preview or a local mode, or when the docs or this README type a D1 database, an R2 bucket or a Worker name that `cloudflare.config.ts` does not name (KV namespace titles are not in the config, so they are not checked); it does not verify that the IDs belong to your account or that the R2 buckets exist. Deploys pass `--no-provision`, so `cf deploy` never creates a resource, and a deploy fails while a bound bucket is missing.

</details>

### Migrations

Module schemas are collected by [`drizzle.schemas.ts`](src/integrations/drizzle-orm/drizzle.schemas.ts), and every table with `createdAt` and `updatedAt` spreads them from `timestamps()` in [`drizzle.columns.ts`](src/integrations/drizzle-orm/drizzle.columns.ts). Generate migrations with:

<details>
<summary>Details</summary>

```sh
bun run db:generate
```

Review and commit SQL files under `src/integrations/drizzle-orm/migrations/` with their schema changes. The deployment scripts and CI apply the target's migrations before deploying. Every `db:migrate:*` and `db:migrations:*` script runs [`scripts/d1-migrations.ts`](scripts/d1-migrations.ts), which calls `cf d1 migrations apply` or `cf d1 migrations list` with the mode's database ID from `cloudflare.config.ts` and `--dir ./src/integrations/drizzle-orm/migrations`; the local modes add `--local`, and `test` also `--persist-to .cloudflare/test-state`. `bun run dev` and `bun run db:seed:local` apply pending migrations to the local development database first; apply them to the local test database with `bun run db:migrate:test`.

| Command                                                                                                                          | Database affected                                                                                                                                                                              |
| -------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `bun run db:migrate:local`                                                                                                       | Local development database under `.cloudflare/state`. `bun run dev` and `bun run db:seed:local` run it first, without a prompt.                                                                |
| `bun run db:reset:local`                                                                                                         | Deletes the local development database, then migrates it.                                                                                                                                      |
| `bun run db:seed:local`                                                                                                          | Migrates, then seeds the local development database: the admin, the curriculum, licences, an order, and demo users with lesson progress and newsletter subscriptions.                          |
| `bun run db:migrate:test`                                                                                                        | Local test database in `.cloudflare/test-state`.                                                                                                                                               |
| `bun run db:reset:test`                                                                                                          | Deletes `.cloudflare/test-state`, then migrates and seeds the local test database.                                                                                                             |
| `bun run db:migrate:preview`                                                                                                     | Remote preview database.                                                                                                                                                                       |
| `bun run db:migrate:production`                                                                                                  | Remote production database.                                                                                                                                                                    |
| `bun run courses:sync:preview`                                                                                                   | Remote preview database: copies production's published courses.                                                                                                                                |
| `bun run orders:backfill-amounts:local`, `bun run orders:backfill-amounts:preview`, `bun run orders:backfill-amounts:production` | The local, remote preview or remote production database: shows the subtotal, net amount and refunded tax of orders mirrored before they were kept, from Polar, and copies them with `--apply`. |
| `bun run orders:backfill:local`, `bun run orders:backfill:preview`, `bun run orders:backfill:production`                         | The local, remote preview or remote production database: copies the discount and billing country of orders mirrored before they were kept, from Polar.                                         |
| `bun run admin:grant:local`, `bun run admin:grant:preview`, `bun run admin:grant:production`                                     | The local, remote preview or remote production database: grants one verified account the `admin` role ([The first admin](#the-first-admin)).                                                   |

`db:migrations:local`, `db:migrations:preview`, and `db:migrations:production` list the migrations each database has not applied yet, without changing anything. `db:studio:local` opens Drizzle Studio on the local SQLite file that the dev server uses, which `scripts/studio-local.ts` locates under `.cloudflare/state/v3/d1/`. `db:studio:preview` and `db:studio:production` open it on a remote database using the corresponding environment file, and the matching `db:introspect:*` scripts introspect D1 through its HTTP API; set the three `CLOUDFLARE_*` credentials to the target account/database for these tools. The full guide is [Database](content/docs/tooling/database.en-US.mdx).

</details>

### Course data

Locally, `bun run db:seed:local` imports `content/courses/saasy-land-courses.json`. On production an admin imports the same file: **Content → Courses**, **Import**, choose the file, **Check file**, then **Import**. Importing it twice changes nothing.

<details>
<summary>Details</summary>

Preview gets production's courses from `bun run courses:sync:preview` (after `vp exec cf auth login`). [`scripts/sync-courses.ts`](scripts/sync-courses.ts) reads production with `SELECT` statements only and copies every published course with its chapters, lessons and link attachments, by id, so running it again changes only what production changed. Lessons new to preview start without a video and show as being recorded, and the others keep preview's videos, because the recordings stay in production's bucket; videos, uploads, file attachments, users, sessions, licences, orders, subscriptions and progress are never copied. See [Copying the courses to preview](content/docs/tooling/database.en-US.mdx#copying-the-courses-to-preview).

</details>

### The first admin

No endpoint, seed, or variable grants the `admin` role on preview or production, where the local seed never runs. There, create the first admin with:

<details>
<summary>Details</summary>

```sh
vp exec cf auth login
bun run admin:grant:production you@example.com
```

Sign up on the site with that address and verify it first. [`scripts/grant-admin.ts`](scripts/grant-admin.ts) reads the account with `cf d1 raw` on the mode's database ([`src/integrations/cloudflare-d1/d1.database.ts`](src/integrations/cloudflare-d1/d1.database.ts)), prints it before and after, refuses an unknown, unverified, or banned account, and changes only that account's `role`. It is the only way to create the first admin, and it is safe: only someone who can write to that Cloudflare account's D1 database can run it, with their own `cf auth login`; the application enforces roles on the server (`authorized(...)` on every admin server function; `requireAdmin` and `requirePermission` only guard the pages); and later admins and editors are granted in **Administration → User management** with **Change role** by an existing admin, or invited there with the `admin` or `editor` role.

</details>

### Automatic GitHub deployments

Pull requests reach `main` only through GitHub's merge queue, which tests each one on top of `main` and the pull requests ahead of it, unless its checks already passed on exactly that code. Put a green pull request in the queue with `bun scripts/enqueue-pr.ts <number>`: it gives the title the commit hook's emoji, which the squash commit on `main` keeps, and runs `gh pr merge --auto --squash`. While the newest whole journey on `main` has not passed, it queues only the pull request that repairs the journey and shows the failed run for any other; see [When the journey fails](content/docs/testing/journey-suite.en-US.mdx#when-the-journey-fails). Every pull request, and every merge group whose code differs from it, uploads the preview Worker as a new version without deploying it (`cf workers versions create --prebuilt`), which proves that Cloudflare accepts the upload, its size and its bindings, while the preview keeps serving `main`. A pull request's version opens at its own `pr-<number>` preview URL, which [`src/lib/ci/link-pr-preview.ts`](src/lib/ci/link-pr-preview.ts) builds from `ENVIRONMENT.PREVIEW.ALIAS_HOST_PATTERN` and CI links in the section Preview of the pull request's description. Without Cloudflare credentials the upload passes and CI writes there that previews are not configured.

<details>
<summary>Details</summary>

The Deploy and Preview workflows deploy only a commit that passed formatting, lint, types, localization, coverage, E2E in Chromium and in WebKit and the Worker upload:

| Event                                | Cloudflare target                                                | GitHub environment           | URL                                                      |
| ------------------------------------ | ---------------------------------------------------------------- | ---------------------------- | -------------------------------------------------------- |
| Push to `main`, from the merge queue | `saasyland-preview` (`preview`), then `saasyland` (`production`) | `Preview`, then `Production` | <https://preview.saasyland.com>, <https://saasyland.com> |
| Manual run of the Preview workflow   | `saasyland-preview` (`preview`)                                  | `Preview`                    | <https://preview.saasyland.com>                          |

Preview is a **shared environment** that runs `main`: each deployment replaces the previous preview, using the same preview D1 database, KV namespace, and R2 bucket, and every migration reaches it before production. It does not create a separate Worker or database for each PR. To try a branch there before it merges, run `gh workflow run preview.yml --ref <branch>` once its checks passed; the next push to `main` puts `main` back. Fork and Dependabot PRs skip the Worker upload, which needs the Cloudflare credentials, and the merge queue uploads their build before they merge.

In [repository Settings → Environments](https://github.com/saasyland/saasyland.com/settings/environments), configure the existing `Preview` and `Production` environments with these secrets:

| Secret                  | Purpose                                                                                                                                                                                                                   |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `CLOUDFLARE_API_TOKEN`  | Authentication of the `cf` CLI, with permission to deploy the Worker and upload its versions, use its configured bindings and custom domains, and apply D1 migrations. Scope the token to the intended account and zones. |
| `CLOUDFLARE_ACCOUNT_ID` | Cloudflare account containing the selected Worker, D1 database, KV namespace, and R2 bucket.                                                                                                                              |

These are deployment credentials. `CLOUDFLARE_API_TOKEN` is separate from the `CLOUDFLARE_ACCESS_TOKEN` used by Drizzle Studio. Repository secrets with the same names can be used as a fallback; environment-specific secrets allow different credentials for preview and production. Follow [Cloudflare's GitHub Actions authentication guide](https://developers.cloudflare.com/workers/ci-cd/external-cicd/github-actions/) when creating the token.

**Secrets, deployment jobs, releases and Cloudflare settings**

The existing Workers must already have every secret that `cloudflare.config.ts` declares for their mode. CI builds with committed dummy credentials from `.env.test` because prerendering initializes provider clients, while still building the real preview or production mode and its Worker entry. No real provider credentials are needed in GitHub, and CI never passes `--secrets-file`, so every secret already on the Worker is kept. A new Worker still needs the initial provisioning described in [Manual preview and production deployment](#manual-preview-and-production-deployment).

Deployment jobs build and verify artifacts, apply the target D1 migrations, deploy the tested revision with `vp exec cf deploy --prebuilt --no-provision`, which reuses the Build Output and the mode it records, with a `--message` naming the event and commit and, on production, a `--tag` with the release tag, then run the live site check (`scripts/verify-deployment.ts`) that the manual deployment scripts run, which fails the job when the deployed site does not answer as expected, so a failed check on preview stops the production deploy. They do not run any of the deploy checks the features declare (`scripts/run-deploy-checks.ts`; today `auth:verify` and `polar:verify`), because CI has no `.env.<environment>` and GitHub holds only the Cloudflare deployment credentials, in `Preview` the journey suite's sandbox settings and in `Production` the CLI journey's test licence key. The URL each GitHub environment links to is typed in the workflow, and [`src/__test__/workflows.test.ts`](src/__test__/workflows.test.ts) fails when it differs from the environment's host in `ENVIRONMENT.DEPLOYED_HOSTS`. A production deploy then submits the pages it added, changed or removed to IndexNow (`src/lib/ci/submit-indexnow.ts`), comparing the sitemap it recorded before the deploy with the new one; both steps may fail without failing the job, because the deploy has already succeeded. Last, a production deploy checks the paid CLI journey: `src/lib/ci/verify-cli-journey.ts` runs the published CLI's `init --dry-run` with the key of a test licence from the `CLI_TEST_LICENSE_KEY` secret of the `Production` environment, which a person adds, so the CLI downloads and checks the licensed bundle of its release from saasyland.com, and then frees its machine. It fails the job when that journey breaks, and only warns while the secret is missing.

CI runs on `main`, merge queue runs, and deployments never cancel one another, with a separate deployment queue per environment; only the superseded checks of a pull request are cancelled. Schema changes must remain compatible with the currently running application because migrations run before the new Worker is deployed. The nightly run of the browser suite in Chromium and WebKit ([`e2e-full.yml`](.github/workflows/e2e-full.yml)) does not gate a deployment. GitHub creates deployment records from the job's `environment` declaration and shows the job's real result. See [GitHub's deployment tracking documentation](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/control-deployments).

After a production deploy succeeds, the `release` job tags the deployed commit `vYYYY.MM.DD` with the UTC date (later deploys that day get `.2`, `.3`, and so on) and publishes a GitHub Release whose notes are the [changelog entries](content/changelog) that release shipped since the previous release tag, each ending with its pull request's number. The production deploy chooses that tag before it builds, so the changelog it ships links each entry to the first release that shipped it. It is the only job with `contents: write`, and preview deploys are never tagged. The changelog dates each entry by the squash commit that brought its pull request to `main`, and the sitemap dates every page by the last commit that changed its sources, so the checkouts that build the site and the `release` job clone the whole history (`fetch-depth: 0`, in one request that the checkout action retries when it fails). In CI, the build fails while the changelog would list an entry as unreleased that is not the pull request's own, or any entry in the merge queue or on `main`. [CI/CD](content/docs/testing/ci.en-US.mdx) explains how to roll back to a release.

The site is deployed continuously, so these dated tags are its versions and `package.json` carries no version number. The CLI is a separate product with semantic versions and its own [release notes](content/docs/cli/releases.en-US.mdx).

Keep this workflow the only deployment owner: disable automatic deploy triggers in Cloudflare Workers Builds so a push does not deploy twice or bypass the CI gate. The Worker is built without source maps (`environments.ssr.build.sourcemap: false` in `vite.config.ts`), because they pushed the upload past Cloudflare's size limit. Production environment branch rules can restrict deployment to `main`; preview rules must allow PR merge refs, the merge queue's `gh-readonly-queue/main/*` branches, whose upload jobs read the Preview credentials, and the branches you deploy with the Preview workflow. Required environment reviewers, if configured, pause deployment until approval.

</details>

### Manual preview and production deployment

After provisioning resources and configuring domains and secrets:

<details>
<summary>Details</summary>

```sh
cp .env.example .env.preview
# Fill in preview secrets and sandbox provider settings before continuing.
bun run deploy:preview
```

For production:

```sh
cp .env.example .env.production
# Fill in production secrets and live provider settings before continuing.
bun run deploy:production
```

**What a deployment script does, step by step**

Each deployment script writes the secrets that `cloudflare.config.ts` declares for that mode from its environment file to `.cloudflare/secrets.<environment>.json` ([`scripts/prepare-deploy-secrets.ts`](scripts/prepare-deploy-secrets.ts)), failing if any is empty or a placeholder such as `[UPDATE]` or `TODO`, runs every `<name>:verify:<environment>` script in `package.json` (`scripts/run-deploy-checks.ts`; today `auth:verify`, which checks that the GitHub and Google client IDs have their providers' formats, and `polar:verify`, which checks that the environment's Polar organisation matches the code), builds the selected environment, checks the generated artifacts, and writes the pages' sitemap, the icons, the web app manifest and the social cards. It then applies the environment's D1 migrations, deploys the Build Output with `vp exec cf deploy --prebuilt --no-provision --secrets-file .cloudflare/secrets.<environment>.json`, which uploads those secrets with the new version, and finally checks the live site: it requests the paths that `LIVE_SITE_CHECKS` names in `src/modules/_core/constants/live-site-checks.ts`: `/`, `/courses`, `/robots.txt`, `/.well-known/security.txt`, `/sitemap.xml`, `/sitemap-pages.xml`, `/sitemap-courses.xml`, `/blog/rss.xml`, `/images/og/site.png`, `/images/logo.png`, `/favicon.ico`, `/icon.svg`, `/apple-touch-icon.png`, `/manifest.webmanifest`, `/api` and `/api/auth/get-session`, requests the entry script that the home page names, expects a not-found answer with `Cache-Control: no-store` for `/_build/missing` and `/fonts/missing`, which no build writes, and starts the GitHub and Google sign-in through `/api/auth/sign-in/social` as the browser does, failing unless each provider's authorize URL is on that provider's host and carries a client ID in that provider's format and a callback to the same host. It retries each failing check twice. Builds alone do not apply remote migrations or deploy resources.

Public pages are prerendered into the assets of the Build Output, `.cloudflare/output/v1/workers/default/assets`, which [`src/lib/build/build-output.ts`](src/lib/build/build-output.ts) locates; protected, authentication, newsletter-action, course, and API routes are excluded from prerendering. After prerendering, [`src/lib/build/deployed-worker.vite.ts`](src/lib/build/deployed-worker.vite.ts) builds the Worker that is deployed again, without the rendered MDX of docs pages, changelog pages and blog posts and without the landing and legal page translations, which only prerendered pages use. The build verifier checks that the Build Output records the mode it was asked to build and that mode's Worker, localized home/legal pages and SEO links, that every docs page and published blog post was prerendered, fonts, client JavaScript, selected route exclusions, and that the deployed Worker holds none of those pages and stays within the file and size limits of `src/modules/_core/constants/performance.ts`.

[`src/lib/build/generate-seo-files.ts`](src/lib/build/generate-seo-files.ts) then reads the head of every prerendered page and writes `.cloudflare/output/v1/workers/default/assets/sitemap-pages.xml`, the blog's RSS feed in every language (`.cloudflare/output/v1/workers/default/assets/blog/rss.xml` and its localized copies), the favicon, the SVG and touch icons, the web app manifest, the organisation's logo and one social card per page under `.cloudflare/output/v1/workers/default/assets/images/og/`, the `/robots.txt` of the build's mode, which in every mode but `production` disallows every path, so the preview deployment keeps crawlers out as well as carrying `noindex`, and `_headers`, the header rules of the files served without the Worker; the Worker serves them all from static assets. The application still requires a Worker for server-rendered routes, authentication, APIs, video delivery, and locale handling.

</details>

## Localization and content

The supported locales are `en-US`, `de-DE`, `es-ES`, `fr-FR`, `it-IT`, `ja-JP`, `pl-PL`, `pt-BR`, and `uk-UA`, defined in [`i18n.constants.ts`](src/integrations/use-intl/i18n.constants.ts).

<details>
<summary>Details</summary>

English uses unprefixed paths. Other languages use the full locale, such as `/de-DE/docs` or `/pl-PL/blog`; short aliases redirect to canonical paths. Switching language opens the current path in the chosen language; the query string and fragment are not carried over. A visitor whose browser prefers another of the site's languages is offered the same page in it, in a bar above the header that is in place from the first paint; the site never redirects. The locale always comes from the URL path, so server functions that need it receive it as input, because their `/_serverFn` URLs carry no locale prefix.

Edit the source MDX and catalogues; the Fumadocs Vite plugin compiles them when the site runs or builds. The public legal routes are `/privacy`, `/terms`, `/refunds`, `/withdrawal`, `/licence`, and `/affiliates`. Review their content when adapting the application to a different business.

- **Messages.** Store UI messages in `messages/{locale}/`, using the same keys, ICU arguments, rich-text tags, file paths, and commands across locales and each language's plural categories.
- **Content.** Store documentation and blog content as `slug.{locale}.mdx` under `content/docs` and `content/blog`, and each pull request's changelog entry as `{number}.{locale}.mdx` under `content/changelog`; localized navigation uses `meta.{locale}.json`.
- **Translation.** Translate frontmatter, visible component attributes, FAQ entries, and body text. Preserve slugs, inline code, MDX components and their untranslated props, code examples, table rows, and link destinations; `bun run check:content` compares them with English.
- **Links.** Write internal links in content as the paths the site serves, such as `/docs/cli` or `/#pricing`: no locale, no trailing slash, `/index` or `.html`. MDX links add the page's locale with `localizeHref`, which keeps the query and fragment, and `bun run check:content` rejects a link the site would redirect.
- Run `bun run check:i18n`, `bun run check:content`, `bun run check:docs-references`, `bun run check:docs-anchors` and `bun run check:glossary` after changes. Builds additionally verify localized home and legal-page output.

**Namespaces, translators, links in code, typography and glossaries**

- Every page route names its one namespace in `staticData: { namespace: NAMESPACES.PAGES.<FEATURE>.<PAGE> }`, whose `metadata.title` and `metadata.description` fill its head, and a layout route lists the namespaces its subtree shares in `sharedNamespaces`. `NAMESPACES` in [`i18n.namespaces.ts`](src/integrations/use-intl/i18n.namespaces.ts) holds every name. Root namespaces (`common`, `components.*`, `errors*` and the features' `navigation.*` labels) load for every page, those in `I18N.SIGNED_IN_NAMESPACES`, such as the features' `dashboard.*` labels, only for the workspace and the admin console, and the translations provider wraps the whole document so error screens are translated too.
- Use one `useTranslations` per component and name the translator `t`. A later `useTranslations` call re-scopes every following `t()` for i18n-ally, and `bun run check:i18n` fails on keys that do not resolve in their scope.
- Link with `<Link to={ROUTES.X}>`; the router adds the locale prefix. For a raw URL in the current locale, such as an authentication callback, use `router.buildLocation(...).publicHref`; for a URL in a given locale, such as an email link, use `localizePathname`.
- Email messages live in `emails.*` namespaces, which `sendEmail` loads on the server, never browser code.
- Address the reader one way in each locale, in the form that `FORMS_OF_ADDRESS` in [`forms-of-address.ts`](src/modules/_core/constants/forms-of-address.ts) names; `bun run check:i18n` rejects the forms that contradict it.
- Keep a number with the word after it, and a separator or a dash with the word before it, through a no-break space, U+00A0; `bun run check:i18n` fails an ordinary space there. See [No-break spaces](content/docs/conventions/translations.en-US.mdx#no-break-spaces).
- Put a no-break space, U+00A0, between a number and the percent sign in German, Spanish and French, and no space in the other locales; `bun run check:i18n` and `bun run check:content` fail an ordinary space before the sign in German, Spanish and French and any space in the other locales.
- Join the words of a product name with a no-break space, U+00A0, in messages and in the `title` and `metaTitle` of docs pages and blog posts; `PRODUCT_NAMES` in `src/modules/_core/constants/product-names.ts` lists the names, and `bun run check:i18n` and `bun run check:content` fail another space there.
- Write an exact version right after its package in a code span, spelled as `package.json`, the workflow or npm spells it, and name everything else by its product name in plain text; `bun run check:content` fails a docs page, blog post or changelog entry that writes an x.y.z version anywhere else. See [Package names and versions](content/docs/conventions/translations.en-US.mdx#package-names-and-versions).
- Never join a number to its word, or one abbreviation to another, with a hyphen, after which a line can break: Geist has no glyph for the non-breaking hyphen, so reword (`a call of {callMinutes, number} minutes`, `Umsatzsteuer-ID` for `USt-IdNr.`); `bun run check:i18n` fails both.
- Write German and Polish copy with the terms of the [German style guide](content/docs/conventions/german-style.en-US.mdx) and the [Polish style guide](content/docs/conventions/polish-style.en-US.mdx); `bun run check:glossary` rejects a term from a never column of its locale's glossary.

</details>

## Landing page videos

The landing page's videos are Remotion compositions in [`remotion/`](remotion/README.md), rendered in every language and kept in Git with their posters.

<details>
<summary>Details</summary>

[`remotion/`](remotion/README.md) contains editable video compositions with a separate npm toolchain. Install it only when editing videos:

```sh
cd remotion
npm ci
npm run check
```

`bun run video:landing:studio [locale]` opens Remotion Studio in one locale; Remotion Studio runs on port 3001. Every video shows the website's own messages in each of its locales, and `bun run video:landing:render` renders them all, or the compositions and locales it names, into `src/presentation/assets/motion/<locale>/`, with full-size and responsive posters; Vite emits them with content hashes under `/_build/`, and the landing page loads only the video and posters of its own locale. The course tour, which plays on request with controls, also ships an MP4 and AVIF posters. Keep the source and published assets in Git. Editor dependencies, bundles, caches, and temporary renders are ignored.

Normal application builds serve the checked-in assets without installing Remotion or rendering videos. Follow the [rendering instructions](remotion/README.md#rendering) when updating a composition or the messages it shows, and regenerate its video and posters together.

The scroll through the landing page at the top of this README, the full landing page it links to, the walks through the customer workspace and the admin console below it and the features page picture come from the test build, on a database that holds only the real courses and the demo data. A pull request that changes what these pages show records them again:

```sh
VITE_GITHUB_TEST_STAR_COUNT=$(curl -s https://api.github.com/repos/saasyland/saasyland.com | jq .stargazers_count) bun run build:test
rm -rf .cloudflare/test-state
bun run db:migrate:test
bun run db:seed:test:courses
bun run start:test --port 3021
bun run readme:media --base-url http://127.0.0.1:3021
```

`readme:media` writes every picture of `README.MEDIA` in `src/modules/_core/constants/readme.ts` into `.github/assets/`: the tours of the landing page, the workspace and the admin console, the full landing page, and screenshots of the features page, a docs page, the blog, the workspace and the admin console. The README shows no other picture from that folder, which `src/__test__/readme.test.ts` checks, so one run refreshes them all; the PageSpeed Insights results in `.github/assets/pagespeed/` are screenshots of PageSpeed Insights. The test build's GitHub double answers with a fixed star count, so `VITE_GITHUB_TEST_STAR_COUNT` gives the build the repository's real one, and `readme:media` stops before it records anything when the landing page shows another count than GitHub. Before it records, it has the test Worker write the demo data of `e2e/data/demo.seed.ts` through the endpoint in `e2e/data/demo.worker.ts`: people with real names on `example.com`, sign-ups over the past weeks, lesson progress, newsletter subscribers, and orders in US dollars, euros and pounds with a refund. For the workspace and the console it signs in on the sign-in page as the demo learner, who has a Complete licence, and as the demo admin, and, for the tours, clicks through each page with a drawn pointer. The users, courses and orders grids each hide one column through their own column-visibility cookie, so each fits whole in the window; the console's screenshots open an order's **Refund** dialog and fill in a draft post in the blog editor. The tours slow the page's animations and videos while they record and time each frame by the page's slowed clock, so a frame is on time unless its screenshot takes longer than a frame's time on that clock, and the frames after a slower one catch up with the tour's plan. They encode the frames with `img2webp` from libwebp (`brew install webp`), lowering the quality step by step when a file comes out too large for a README.

</details>

## Contributing

Read [`.github/CONTRIBUTING.md`](.github/CONTRIBUTING.md) and the [Code of Conduct](.github/CODE_OF_CONDUCT.md) before contributing, and [`.github/SUPPORT.md`](.github/SUPPORT.md) for where to get help. Report vulnerabilities privately as [`.github/SECURITY.md`](.github/SECURITY.md) describes, not in a public issue.

<details>
<summary>Details</summary>

Before opening a pull request, run the checks relevant to your change. The application verification sequence is:

```sh
bun run check
bun run test:coverage
bun run build:test
bun run test:e2e:install
bunx playwright test -c e2e e2e/specs/<spec>.spec.ts --project=chromium
```

The last command builds the local test application when it starts its own server and runs the specs you name in Chromium: run the ones that cover your change. CI runs every spec in Chromium and WebKit on the pull request, and the visual tests in Chromium, and it merges only when all of them pass; `bun run test:e2e:pr` runs every spec locally in Chromium. Run `bun run test:e2e` as well for changes that may behave differently in WebKit. Use the isolated test build for provider-independent checks, and validate real provider integrations separately when changing their configuration.

- **Conventions.** Follow the [conventions](content/docs/conventions/index.en-US.mdx) and the [architecture guides](content/docs/architecture), and use the existing [theme, typography and radius definitions](src/presentation/styles): every corner takes `rounded-lg`, `rounded-md`, `rounded-sm` or `rounded-full` by the kind of element, and the linter fails `bun run check` on any other radius (see [Theme](content/docs/ui/theme.en-US.mdx#corner-radius)); text sizes come from the theme's type scale, which the linter enforces too, and code is set in the mono face.
- **Docs and changelog.** Keep tests beside their owner, update localized content and documentation under `content/docs/` when changing user-facing behavior, and add the pull request's changelog entry, `content/changelog/<number>.<locale>.mdx` in every locale, once it has its number (see [Changelog entries](content/docs/conventions/git-workflow.en-US.mdx#changelog-entries)).
- **Agent skills.** Optional agent guidance can be restored with `bun run skills:sync`. It rebuilds the vendor skills in `.agents/skills` from `skills-lock.json`, one folder per skill, and links each one into `.claude/skills`, where Claude Code finds it; the lock holds only the skills for libraries the code uses; `bun run skills:update` moves every skill to the latest commit of its source first. `bun run deps:update` updates the dependencies and the skills together, and `bun run check` fails when a package that a skill documents moved without a skills update or when the installed skills differ from the lock or pass their description budget; see [Vendor skills](content/docs/agents/skills/index.en-US.mdx#vendor-skills). The command replaces the vendor skills and keeps the repository's own skills, which are committed in `.agents/skills`, held to their shape by `bun run check:own-skills` and described in [Skills](content/docs/agents/skills/index.en-US.mdx).
- **Agent settings.** `.claude/settings.json` holds the permissions and hooks Claude Code runs with in this repository: it refuses force pushes other than `--force-with-lease`, skipped Git hooks, hand merges, deploys, remote migrations, secret commands and reads of `.env*` other than `.env.example` and `.env.test`, asks before an edit to an `.env*` file, formats and lints each edited file, and names a free browser test port when a session starts; see [Permissions and human review](content/docs/agents/human-review.en-US.mdx).
- **Issues and pull requests.** Every issue and pull request follows a template from `.github/`, and a check names each section that is missing or empty; [Issues and pull requests](content/docs/conventions/issues-and-pull-requests.en-US.mdx) describes the path from an idea to a merged change, and how to use the templates in your own project.
- **Work on an issue.** "Work on #N" is the whole instruction for a coding agent: it creates the branch of the issue in your checkout, works there where you see each change, checks it, opens the pull request and, once you have said that it may merge, takes it through the merge queue; see [Work on an issue](content/docs/agents/work-on-an-issue.en-US.mdx).
- **Review before the merge.** A person reads a change an agent writes while CI tests it: the agent opens a pull request once the change is finished, amends it for each change the reviewer asks for, and puts it in the merge queue only when they say so; see [Review before the merge](content/docs/conventions/git-workflow.en-US.mdx#review-before-the-merge).
- **Pull requests.** For documentation corrections, verify commands and links against the implementation. For feature changes, describe the resulting behavior, relevant validation, and any workflow left incomplete in the pull request. An admin screen ships only with a real source for its data.

</details>

## Licensing

> [!IMPORTANT]
> The website code in this repository is MIT licensed; its editorial content and artwork are not. The SaaSy Land CLI and its templates are proprietary and sold separately.

The MIT licence in [`LICENSE`](LICENSE) applies to the website source code and associated technical documentation as scoped in this section.

### Website source code

The MIT licence below applies to the source code and associated technical documentation of this public `saasyland.com` website, including its account, checkout, and licence-management implementation. It does not license the SaaSy Land product, the editorial content and artwork, or the brand assets identified below.

A commercial purchase is not required to reuse the MIT-covered website code.

### Proprietary product

The SaaSy Land CLI, private generator templates, and separately supplied paid learning and design material are proprietary. They are not covered by this repository's MIT licence. Their use is governed by the commercial product agreement, presented on [`/licence`](https://saasyland.com/licence). The CLI is maintained in a separate, private repository; npm lets anyone install it, and using it requires a purchase and a valid licence key under the [SaaSy Land Commercial Licence](https://saasyland.com/licence). Publishing this website's source code does not grant access to or rights in that product.

Generated applications do not require a runtime licence key. The website checks licence keys and machine activations for the CLI through its licence API; the private CLI's installation and generation are not part of this repository.

### Editorial content and artwork

The MIT licence does not cover SaaSy Land's editorial content and artwork in this repository: the blog posts (text and images), the marketing copy of the landing page and its pricing section, the course texts and covers, and the illustrations and videos made for the site. They are © Piotr Borowiecki, all rights reserved. You may quote short passages with attribution and a link to the original on saasyland.com. The website source code and its technical documentation remain covered by the MIT licence.

Code examples are the exception. Every code block in a blog post or a docs page, in every locale, is licensed under the MIT licence in [`LICENSE`](LICENSE): you may copy, adapt and use it in your own work, including commercially, if you keep its copyright and permission notice in every copy or substantial portion, as that licence requires. The text and images of a blog post around its code blocks stay reserved.

This reservation covers these paths:

- Blog posts: `content/blog/`, every post in every locale, apart from its code blocks.
- Blog images: `public/images/blog/`, the cover images and the author's portrait.
- Marketing copy of the landing page and its pricing section: `messages/*/pages.landing.json`, `messages/*/pages.landing.*.json` and `messages/*/components.custom.pricing.json`.
- Course texts and covers: the titles, summaries, outcomes, prerequisites and chapter and lesson titles and summaries in `content/courses/saasy-land-courses.json`, and the covers in `content/courses/covers/`. The file's slugs, statuses, levels and other fields that are not text stay MIT.
- Illustrations and videos: `src/presentation/assets/motion/`, the rendered landing videos and their poster images in every locale; the copy only those videos show, in `messages/*/landing-videos.json` and `messages/*/landing-videos.page-designer.json`; and `remotion/public/author.jpg`, the author's portrait they show.

Everything else stays under the MIT licence, including the Remotion source in `remotion/src/` that renders the videos, the section order in `content/pages/landing.json`, every other message namespace, the documentation in `content/docs/` and the changelog in `content/changelog/`.

### Name and branding

No trademark rights are granted in the SaaSy Land name, product names, logos, or other brand identifiers. SaaSy Land's original logos and brand artwork are excluded from the MIT copyright grant; all rights in those assets are reserved unless separately licensed. This reservation does not cover generic interface components or third-party assets. Reusing the website code does not permit you to present your product or website as SaaSy Land or imply our endorsement. Truthful references, required attribution, and uses permitted by applicable law remain unaffected.

### Existing and third-party rights

These scope statements do not revoke permissions already granted for material previously released under MIT or another licence. Third-party code, fonts, icons, and other assets retain their respective licences and required notices.

### MIT License — website source code

The full MIT licence text is in [`LICENSE`](LICENSE).
