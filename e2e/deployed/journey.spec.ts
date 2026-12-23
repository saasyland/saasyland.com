import type { APIRequestContext, Locator, Page, TestInfo } from "@playwright/test"
import type { models } from "@polar-sh/sdk/2026-10"
import { CLI_VARIABLE, CREDENTIALS_STORE, EXIT_CODE } from "@saasyland/stack/cli"
import assert from "node:assert/strict"
import * as zod from "zod"

import { POLAR_LICENSE_KEY_STATUS, POLAR_ORDER_STATUS } from "~/src/integrations/polar/polar.constants"
import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { DEFAULT_PAGE_SIZE } from "~/src/modules/_core/constants/pagination"
import { CURRENCY_FORMAT, DEFAULT_CURRENCY_CODE } from "~/src/modules/_core/constants/pricing"
import { toMinorUnits } from "~/src/modules/_core/utils/currency"
import {
  LICENSE_ACTIVATION_LIMITS,
  LICENSE_CHECKOUT_FIELD,
  LICENSE_CHECKOUT_METADATA,
  LICENSE_TIER,
  LICENSE_TIERS,
  type LicenseTier,
} from "~/src/modules/license/license.constants"
import { pppMultiplierKey, regionalPrice as roundedRegionalPrice } from "~/src/modules/license/license.pricing"
import { ORDER_CHECKOUT_METADATA } from "~/src/modules/order/order.constants"

import { CLI_COMMAND, CLI_KEY_LINES } from "~/src/data/cli"
import { TIER_PRICES } from "~/src/data/license"

import { CLI_ERROR, CLI_RESULT, type Machine, createMachine, runCli, storedCredentials } from "~/e2e/deployed/cli"
import { deliveredEmailHtml, inboxAddress, verificationLink } from "~/e2e/deployed/inbox"
import { POLAR_SANDBOX_CHECKOUT, PolarCheckoutPage } from "~/e2e/deployed/polar-checkout-page"
import { accountOrders, orderLicenseKey, refundOrder, refundPaidOrders } from "~/e2e/deployed/sandbox"
import { PRODUCT_IDS } from "~/e2e/deployed/settings"
import { test as base, expect, signedInUserId } from "~/e2e/fixtures/auth"
import { showLargestPage } from "~/e2e/fixtures/data-grid"
import { waitForHydration } from "~/e2e/fixtures/hydration"
import { showLicenseKey } from "~/e2e/fixtures/license"
import { checkoutOverlay } from "~/e2e/fixtures/polar-checkout"
import type { AuthPage } from "~/e2e/pages/auth-page"
import { APP_NAVIGATION_WAIT_UNTIL, type BasePage } from "~/e2e/pages/base-page"
import purchaseEmailMessages from "~/messages/en-US/emails.purchase-confirmation-email.json" with { type: "json" }
import { ROUTES } from "~/src/routes"

interface Buyer {
  readonly email: string
  readonly name: string
  readonly tier: LicenseTier
  readonly userId: string
}

interface Pages {
  readonly appPage: BasePage
  readonly page: Page
}

interface Machines {
  readonly ci: readonly Machine[]
  readonly overflow: Machine
  readonly workstation: Machine
}

interface JourneyFixtures {
  buyers: Set<string>
}

const TIER_NAMES = {
  [LICENSE_TIER.AGENCY]: "Agency",
  [LICENSE_TIER.COMPLETE]: "Complete",
  [LICENSE_TIER.CORE]: "Core",
} as const satisfies Record<LicenseTier, string>

const UPGRADE = { from: LICENSE_TIER.CORE, journey: "upgrade", to: LICENSE_TIER.COMPLETE } as const

type Journey = LicenseTier | typeof UPGRADE.journey

const journeyTag = (journey: Journey): string => `@${journey}`

const RUN = crypto.randomUUID().slice(0, 8)
const WEBHOOK_TIMEOUT_MS = 120_000
const WORKSTATION_SLOT = 1
const LICENCE_KEY = /^SAASYLAND(?:-[\dA-F]+)+$/u
const RUNNER_COUNTRY = /^loc=(?<country>[A-Z]{2})$/mu
const REFUNDED_NOTICE = "This licence was refunded, so its key no longer works. Write to us if that looks wrong."

const OVERLAY_EVENT = { CONFIRMED: "confirmed", LOADED: "loaded", SUCCESS: "success" } as const
const OVERLAY_MESSAGE = { LOG: "Polar checkout event:", TYPE: "POLAR_CHECKOUT" } as const

const logOverlayEvents = ({ prefix, type }: { readonly prefix: string; readonly type: string }): void => {
  globalThis.addEventListener("message", ({ data }: MessageEvent<unknown>) => {
    if (typeof data === "object" && data !== null && Reflect.get(data, "type") === type) {
      console.info(`${prefix} ${String(Reflect.get(data, "event"))}`)
    }
  })
}

const overlayPhases = (events: readonly string[]): string[] => events.filter((event, index) => event !== events[index - 1])

const overlayEvents = async (page: Page): Promise<string[]> => {
  const events: string[] = []
  page.on("console", (message) => {
    if (message.text().startsWith(OVERLAY_MESSAGE.LOG)) {
      events.push(message.text().slice(OVERLAY_MESSAGE.LOG.length).trim())
    }
  })
  await page.evaluate(logOverlayEvents, { prefix: OVERLAY_MESSAGE.LOG, type: OVERLAY_MESSAGE.TYPE })

  return events
}

const test = base.extend<JourneyFixtures>({
  buyers: async ({}, runWith) => {
    const buyers = new Set<string>()
    await runWith(buyers)
    await Promise.all([...buyers].map((userId) => refundPaidOrders(userId)))
  },
})

const formatPrice = (amount: number): string => new Intl.NumberFormat(I18N.DEFAULT_LOCALE, CURRENCY_FORMAT).format(amount)

const regionalPrice = async ({ request, tier }: { readonly request: APIRequestContext; readonly tier: LicenseTier }): Promise<number> => {
  const response = await request.get("/cdn-cgi/trace")
  const trace = await response.text()

  return roundedRegionalPrice({
    amount: TIER_PRICES[tier],
    multiplierKey: pppMultiplierKey(RUNNER_COUNTRY.exec(trace)?.groups?.["country"]),
  })
}

const ciRepository = ({ journey, slot }: { readonly journey: Journey; readonly slot: number }): string =>
  `journey/${RUN}/${journey}/${String(slot)}`

const usage = ({ tier, used }: { readonly tier: LicenseTier; readonly used: number }): string =>
  `${String(used)} of ${String(LICENSE_ACTIVATION_LIMITS[tier])}`

const licenceTier = ({ page, tier }: { readonly page: Page; readonly tier: LicenseTier }): Locator =>
  page.getByRole("definition").filter({ hasText: new RegExp(`^${TIER_NAMES[tier]}$`, "u") })

const limitReached = ({ machinesUsed, tier }: { readonly machinesUsed: number; readonly tier: LicenseTier }): Record<string, unknown> => ({
  exitCode: EXIT_CODE.NO_PERMISSION,
  output: {
    api: { code: CLI_ERROR.ACTIVATION_LIMIT_REACHED, license: { machineLimit: LICENSE_ACTIVATION_LIMITS[tier], machinesUsed, tier } },
    reason: CLI_ERROR.ACTIVATION_LIMIT_REACHED,
  },
})

const signUp = async ({
  authPage,
  journey,
  page,
  tier,
}: {
  readonly authPage: AuthPage
  readonly journey: Journey
  readonly page: Page
  readonly tier: LicenseTier
}): Promise<Buyer> => {
  const email = inboxAddress(`journey-${RUN}-${journey}`)
  const name = `Journey ${TIER_NAMES[tier]}`
  const password = `${crypto.randomUUID()}-Journey!`

  await authPage.gotoSignUp()
  await waitForHydration(page.getByRole("main"))
  await authPage.nameField().fill(name)
  await authPage.emailField().fill(email)
  await authPage.signUpPasswordField().fill(password)
  await authPage.signUpSubmitButton().click()
  await expect(page).toHaveURL(/\/auth\/verify-email\?email=/u)

  const link = await verificationLink(email)
  await page.goto(link.toString(), { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await expect(page).toHaveURL(/\/app\/?$/u)
  const userId = await signedInUserId(page)

  return { email, name, tier, userId }
}

const checkOut = async ({
  button,
  buyer,
  pages: { appPage, page },
  tier,
}: {
  readonly button: Locator
  readonly buyer: Buyer
  readonly pages: Pages
  readonly tier: LicenseTier
}): Promise<void> => {
  const startedAt = page.url()
  const events = await overlayEvents(page)
  const otherTiers = LICENSE_TIERS.filter((other) => other !== tier)
  const thanked = await Promise.all(otherTiers.map((other) => appPage.watchForText(`Thank you for buying ${TIER_NAMES[other]}.`)))
  await button.click()
  await expect(checkoutOverlay(page)).toHaveAttribute("src", POLAR_SANDBOX_CHECKOUT)
  await expect(checkoutOverlay(page)).toBeFocused()
  expect(page.url()).toBe(startedAt)
  await new PolarCheckoutPage(page).pay(buyer)

  await page.waitForURL(/\/app\?checkoutId=/u, { timeout: WEBHOOK_TIMEOUT_MS })
  const { searchParams } = new URL(page.url())
  expect(Object.fromEntries(searchParams)).toMatchObject({ tier })
  await expect(checkoutOverlay(page)).toHaveCount(0)
  test.info().annotations.push({ description: `${TIER_NAMES[tier]}: ${events.join(", ")}`, type: "overlay events" })
  expect(overlayPhases(events)).toEqual([OVERLAY_EVENT.LOADED, OVERLAY_EVENT.CONFIRMED, OVERLAY_EVENT.SUCCESS])
  await appPage.waitForAppReady()
  await expect(page.getByRole("heading", { name: "Your licence is active" })).toBeVisible({ timeout: WEBHOOK_TIMEOUT_MS })
  await expect(page.getByText(`Thank you for buying ${TIER_NAMES[tier]}.`, { exact: false })).toBeVisible()
  await expect(page.getByRole("region", { name: "Get started" })).toBeVisible()
  expect(await Promise.all(thanked.map((saw) => saw()))).toStrictEqual(otherTiers.map(() => false))
}

const buy = async ({ buyer, pages, price }: { readonly buyer: Buyer; readonly pages: Pages; readonly price: number }): Promise<void> => {
  await pages.appPage.open(ROUTES.APP.LICENSE)
  const offer = pages.page.getByRole("region", { name: "Get your licence" })
  await expect.poll(() => offer.ariaSnapshot()).toContain(formatPrice(price))

  await checkOut({
    button: offer.getByRole("button", { exact: true, name: `Get ${TIER_NAMES[buyer.tier]}` }),
    buyer,
    pages,
    tier: buyer.tier,
  })
}

const paidOrder = async ({ buyer: { tier, userId }, price }: { readonly buyer: Buyer; readonly price: number }): Promise<models.Order> => {
  const [order, ...others] = await accountOrders(userId)
  assert.ok(order)
  expect(others).toEqual([])
  expect(order).toMatchObject({
    custom_field_data: { [LICENSE_CHECKOUT_FIELD.WITHDRAWAL_CONSENT]: true },
    metadata: { [ORDER_CHECKOUT_METADATA.LOCALE]: I18N.DEFAULT_LOCALE },
    product_id: PRODUCT_IDS[tier],
    status: POLAR_ORDER_STATUS.PAID,
    subtotal_amount: toMinorUnits({ amount: price, currency: DEFAULT_CURRENCY_CODE }),
  })

  return order
}

const issuedKey = async ({ pages, tier }: { readonly pages: Pages; readonly tier: LicenseTier }): Promise<string> => {
  const { page } = pages
  const key = page.getByText(LICENCE_KEY)
  await expect(async () => {
    await pages.appPage.open(ROUTES.APP.LICENSE)
    await expect(licenceTier({ page, tier })).toBeVisible()
  }).toPass({ timeout: WEBHOOK_TIMEOUT_MS })
  await expect(key).toHaveCount(0)
  await showLicenseKey(page)

  await expect(key).toBeVisible()
  await expect(page.getByText("Activate the key with the SaaSy Land CLI on each machine you build on. Keep the key private.")).toBeVisible()
  await Promise.all(CLI_KEY_LINES.map(({ command }) => expect(page.getByRole("button", { name: `Copy ${command}` })).toBeVisible()))
  await expect(page.getByText(`In CI, store the key as a secret in ${CLI_VARIABLE.LICENSE_KEY}.`)).toBeVisible()
  await expect(page.getByText(usage({ tier, used: 0 }), { exact: true })).toBeVisible()
  await expect(page.getByText("No machines have used this key yet.")).toBeVisible()

  return zod
    .string()
    .regex(LICENCE_KEY)
    .parse(await key.textContent())
}

const machines = async ({
  journey,
  key,
  origin,
  testInfo,
  tier,
}: {
  readonly journey: Journey
  readonly key: string
  readonly origin: string
  readonly testInfo: TestInfo
  readonly tier: LicenseTier
}): Promise<Machines> => {
  const npmCache = testInfo.outputPath("npm-cache")
  const limit = LICENSE_ACTIVATION_LIMITS[tier]
  const ciMachine = (slot: number): Promise<Machine> =>
    createMachine({
      apiUrl: origin,
      ci: { licenseKey: key, repository: ciRepository({ journey, slot }) },
      home: testInfo.outputPath("machines", `ci-${String(slot)}`),
      npmCache,
      project: testInfo.project.name,
    })

  return {
    ci: await Promise.all(Array.from({ length: limit - WORKSTATION_SLOT }, (_, index) => ciMachine(WORKSTATION_SLOT + index + 1))),
    overflow: await ciMachine(limit + 1),
    workstation: await createMachine({
      apiUrl: origin,
      home: testInfo.outputPath("machines", "workstation"),
      npmCache,
      project: testInfo.project.name,
    }),
  }
}

for (const tier of LICENSE_TIERS) {
  const limit = LICENSE_ACTIVATION_LIMITS[tier]
  const label = `Journey ${TIER_NAMES[tier]} workstation`

  test(
    `${TIER_NAMES[tier]}: pays in the Polar sandbox, uses its ${String(limit)} machines with the published CLI and loses the key to a refund`,
    { tag: journeyTag(tier) },
    async ({ appPage, authPage, buyers, origin, page, request }, testInfo) => {
      const pages = { appPage, page }
      const price = await regionalPrice({ request, tier })
      const buyer = await test.step("sign up and verify the email address", () => signUp({ authPage, journey: tier, page, tier }))
      buyers.add(buyer.userId)

      await test.step("pay the regional price with the Stripe test card", () => buy({ buyer, pages, price }))
      const order = await test.step("Polar records the order of the tier", () => paidOrder({ buyer, price }))
      await test.step("the buyer receives the confirmation of the consent to immediate supply by email", async () => {
        expect(
          await deliveredEmailHtml({ recipient: buyer.email, subject: purchaseEmailMessages.subject.replace("{tier}", TIER_NAMES[tier]) }),
        ).toContain("so the right of withdrawal does not apply to this order")
      })
      const key = await test.step("the webhooks issue the key on /app/license", () => issuedKey({ pages, tier }))
      const { ci, overflow, workstation } = await machines({ journey: tier, key, origin, testInfo, tier })

      const activationId = await test.step("activate this machine with the key", async () => {
        expect(await runCli({ inputs: [CLI_COMMAND.ACTIVATE, key, "--label", label], machine: workstation })).toMatchObject({
          exitCode: EXIT_CODE.SUCCESS,
          output: { license: { machineLimit: limit, machinesUsed: WORKSTATION_SLOT, tier }, result: CLI_RESULT.ACTIVATED },
        })
        const stored = await storedCredentials(workstation)
        assert.ok(stored)
        expect(stored).toMatchObject({ credentials: { key }, mode: CREDENTIALS_STORE.FILE_MODE })

        return stored.credentials.activationId
      })

      await test.step("activating again keeps the same slot, and whoami shows it", async () => {
        expect(await runCli({ inputs: [CLI_COMMAND.ACTIVATE], machine: workstation })).toMatchObject({
          exitCode: EXIT_CODE.SUCCESS,
          output: { activationId, license: { machinesUsed: WORKSTATION_SLOT }, result: CLI_RESULT.ALREADY_ACTIVATED },
        })
        expect(await runCli({ inputs: [CLI_COMMAND.WHOAMI], machine: workstation })).toMatchObject({
          exitCode: EXIT_CODE.SUCCESS,
          output: {
            activationId,
            license: { machineLimit: limit, machinesUsed: WORKSTATION_SLOT, tier },
            machines: [{ current: true, id: activationId, label }],
            result: CLI_RESULT.LICENSE_ACTIVE,
          },
        })
      })

      await test.step("CI machines fill the remaining slots and the next one is refused", async () => {
        for (const [index, machine] of ci.entries()) {
          expect(await runCli({ inputs: [CLI_COMMAND.ACTIVATE], machine })).toMatchObject({
            exitCode: EXIT_CODE.SUCCESS,
            output: { license: { machinesUsed: WORKSTATION_SLOT + index + 1 }, result: CLI_RESULT.ACTIVATED },
          })
        }

        expect(await runCli({ inputs: [CLI_COMMAND.ACTIVATE], machine: overflow })).toMatchObject(
          limitReached({ machinesUsed: limit, tier }),
        )
        expect(await storedCredentials(overflow)).toBeUndefined()
      })

      await test.step("free a CI slot on /app/license, and the refused machine takes it", async () => {
        const freed = ci.at(-1)
        assert.ok(freed)
        await pages.appPage.open(ROUTES.APP.LICENSE)
        await expect(page.getByText(usage({ tier, used: limit }), { exact: true })).toBeVisible()
        const machinesCard = page
          .locator("[data-slot=card]")
          .filter({ has: page.getByRole("heading", { exact: true, level: 2, name: "Machines" }) })
        await waitForHydration(machinesCard)
        if (limit > DEFAULT_PAGE_SIZE) {
          await showLargestPage(machinesCard)
        }

        await expect(page.getByText(label, { exact: true })).toBeVisible()

        const machine = page
          .getByRole("row")
          .filter({ has: page.getByText(`CI ${ciRepository({ journey: tier, slot: limit })}`, { exact: true }) })
        await machine.getByRole("button", { name: `Free the slot of CI ${ciRepository({ journey: tier, slot: limit })}` }).click()
        await page.getByRole("alertdialog", { name: "Free this slot?" }).getByRole("button", { name: "Free the slot" }).click()
        await expect(page.getByText("Slot freed.")).toBeVisible()
        await expect(page.getByText(usage({ tier, used: limit - 1 }), { exact: true })).toBeVisible()

        expect(await runCli({ inputs: [CLI_COMMAND.WHOAMI], machine: freed })).toMatchObject({
          exitCode: EXIT_CODE.NO_PERMISSION,
          output: { reason: CLI_ERROR.ACTIVATION_NOT_FOUND },
        })
        expect(await runCli({ inputs: [CLI_COMMAND.ACTIVATE], machine: overflow })).toMatchObject({
          exitCode: EXIT_CODE.SUCCESS,
          output: { license: { machinesUsed: limit }, result: CLI_RESULT.ACTIVATED },
        })
      })

      await test.step("deactivate frees this machine and removes its credentials", async () => {
        expect(await runCli({ inputs: [CLI_COMMAND.DEACTIVATE], machine: workstation })).toMatchObject({
          exitCode: EXIT_CODE.SUCCESS,
          output: { activationId, license: { machinesUsed: limit - 1 }, result: CLI_RESULT.DEACTIVATED },
        })
        expect(await storedCredentials(workstation)).toBeUndefined()
        expect(await runCli({ inputs: [CLI_COMMAND.WHOAMI], machine: workstation })).toMatchObject({
          exitCode: EXIT_CODE.NO_PERMISSION,
          output: { reason: CLI_ERROR.NOT_ACTIVATED },
        })
      })

      await test.step("a refund in the Polar sandbox stops the key and removes the credentials", async () => {
        await refundOrder(order)
        await expect(async () => {
          await pages.appPage.open(ROUTES.APP.LICENSE)
          await expect(page.getByText(REFUNDED_NOTICE)).toBeVisible()
        }).toPass({ timeout: WEBHOOK_TIMEOUT_MS })
        expect(await accountOrders(buyer.userId)).toMatchObject([{ status: POLAR_ORDER_STATUS.REFUNDED }])

        expect(await runCli({ inputs: [CLI_COMMAND.WHOAMI], machine: overflow })).toMatchObject({
          exitCode: EXIT_CODE.NO_PERMISSION,
          output: { reason: CLI_ERROR.LICENSE_REFUNDED },
        })
        expect(await storedCredentials(overflow)).toBeUndefined()
      })
    },
  )
}

{
  const { from, journey, to } = UPGRADE
  const fromLimit = LICENSE_ACTIVATION_LIMITS[from]
  const toLimit = LICENSE_ACTIVATION_LIMITS[to]
  const label = `Journey ${TIER_NAMES[from]} to ${TIER_NAMES[to]} workstation`
  const upgradeName = `Upgrade to ${TIER_NAMES[to]}`

  test(
    `${TIER_NAMES[from]} to ${TIER_NAMES[to]}: pays the difference in the Polar sandbox, keeps the key with ${String(toLimit)} machines, and a refund of the upgrade returns ${TIER_NAMES[from]}`,
    { tag: journeyTag(journey) },
    async ({ appPage, authPage, buyers, origin, page, request }, testInfo) => {
      const pages = { appPage, page }
      const [price, higherPrice] = await Promise.all([regionalPrice({ request, tier: from }), regionalPrice({ request, tier: to })])
      const difference = higherPrice - price
      const buyer = await test.step("sign up and verify the email address", () => signUp({ authPage, journey, page, tier: from }))
      buyers.add(buyer.userId)

      await test.step("pay the regional price with the Stripe test card", () => buy({ buyer, pages, price }))
      const order = await test.step("Polar records the order of the tier", () => paidOrder({ buyer, price }))
      const key = await test.step("the webhooks issue the key on /app/license", () => issuedKey({ pages, tier: from }))
      const { ci, overflow, workstation } = await machines({ journey, key, origin, testInfo, tier: to })
      const lowerSlots = ci.slice(0, fromLimit - WORKSTATION_SLOT)
      const addedSlots = ci.slice(fromLimit - WORKSTATION_SLOT)
      const [firstAdded] = addedSlots
      assert.ok(firstAdded)

      const activationId = await test.step("the key fills the lower tier's machines, and the next one is refused", async () => {
        expect(await runCli({ inputs: [CLI_COMMAND.ACTIVATE, key, "--label", label], machine: workstation })).toMatchObject({
          exitCode: EXIT_CODE.SUCCESS,
          output: { license: { machineLimit: fromLimit, machinesUsed: WORKSTATION_SLOT, tier: from }, result: CLI_RESULT.ACTIVATED },
        })
        for (const [index, machine] of lowerSlots.entries()) {
          expect(await runCli({ inputs: [CLI_COMMAND.ACTIVATE], machine })).toMatchObject({
            exitCode: EXIT_CODE.SUCCESS,
            output: { license: { machinesUsed: WORKSTATION_SLOT + index + 1 }, result: CLI_RESULT.ACTIVATED },
          })
        }

        expect(await runCli({ inputs: [CLI_COMMAND.ACTIVATE], machine: firstAdded })).toMatchObject(
          limitReached({ machinesUsed: fromLimit, tier: from }),
        )
        expect(await orderLicenseKey({ orderId: order.id, userId: buyer.userId })).toMatchObject({
          limit_activations: fromLimit,
          status: POLAR_LICENSE_KEY_STATUS.GRANTED,
        })
        const stored = await storedCredentials(workstation)
        assert.ok(stored)

        return stored.credentials.activationId
      })

      await test.step("the licence page offers the higher tier for its price less what was paid", async () => {
        await pages.appPage.open(ROUTES.APP.LICENSE)
        await page.getByRole("link", { name: upgradeName }).click()
        await expect(page).toHaveURL(`/app/license?tier=${to}`)
        const offer = page.getByRole("region", { name: upgradeName })
        await expect(offer.getByText(formatPrice(difference), { exact: true })).toBeVisible()
        await expect(
          offer.getByText(
            `${TIER_NAMES[to]} costs you ${formatPrice(higherPrice)}, less the ${formatPrice(price)} you have paid for your licence.`,
          ),
        ).toBeVisible()
        await expect(
          offer.getByText(`Your key stays the same and then activates up to ${String(toLimit)} machines instead of ${String(fromLimit)}.`),
        ).toBeVisible()
      })

      await test.step("pay the difference with the Stripe test card", async () => {
        const offer = page.getByRole("region", { name: upgradeName })
        await checkOut({ button: offer.getByRole("button", { name: upgradeName }), buyer, pages, tier: to })
      })
      const upgrade = await test.step("Polar records the upgrade order at the difference", async () => {
        const orders = await accountOrders(buyer.userId)
        const [upgradeOrder, ...others] = orders.filter(({ id }) => id !== order.id)
        assert.ok(upgradeOrder)
        expect(others).toEqual([])
        expect(upgradeOrder).toMatchObject({
          custom_field_data: { [LICENSE_CHECKOUT_FIELD.WITHDRAWAL_CONSENT]: true },
          metadata: {
            [ORDER_CHECKOUT_METADATA.LOCALE]: I18N.DEFAULT_LOCALE,
            [LICENSE_CHECKOUT_METADATA.UPGRADE_FROM_ORDER]: order.id,
            [LICENSE_CHECKOUT_METADATA.UPGRADE_FROM_TIER]: from,
          },
          product_id: PRODUCT_IDS[to],
          status: POLAR_ORDER_STATUS.PAID,
          subtotal_amount: toMinorUnits({ amount: difference, currency: DEFAULT_CURRENCY_CODE }),
        })

        return upgradeOrder
      })

      await test.step("the key stays the same with the higher tier's limit, and the upgrade order's own key is disabled", async () => {
        await expect(async () => {
          expect(await orderLicenseKey({ orderId: order.id, userId: buyer.userId })).toMatchObject({
            limit_activations: toLimit,
            status: POLAR_LICENSE_KEY_STATUS.GRANTED,
          })
          expect(await orderLicenseKey({ orderId: upgrade.id, userId: buyer.userId })).toMatchObject({
            status: POLAR_LICENSE_KEY_STATUS.DISABLED,
          })
        }).toPass({ timeout: WEBHOOK_TIMEOUT_MS })
        await pages.appPage.open(ROUTES.APP.LICENSE)
        await expect(licenceTier({ page, tier: to })).toBeVisible()
        await showLicenseKey(page)
        await expect(page.getByText(LICENCE_KEY)).toHaveText(key)
        await expect(page.getByText(usage({ tier: to, used: fromLimit }), { exact: true })).toBeVisible()
        await expect(page.getByRole("link", { name: upgradeName })).toHaveCount(0)
      })

      await test.step("the refused machine and the next ones take the higher tier's slots, and the one after is refused", async () => {
        for (const [index, machine] of addedSlots.entries()) {
          expect(await runCli({ inputs: [CLI_COMMAND.ACTIVATE], machine })).toMatchObject({
            exitCode: EXIT_CODE.SUCCESS,
            output: { license: { machineLimit: toLimit, machinesUsed: fromLimit + index + 1, tier: to }, result: CLI_RESULT.ACTIVATED },
          })
        }

        expect(await runCli({ inputs: [CLI_COMMAND.ACTIVATE], machine: overflow })).toMatchObject(
          limitReached({ machinesUsed: toLimit, tier: to }),
        )
        expect(await runCli({ inputs: [CLI_COMMAND.WHOAMI], machine: workstation })).toMatchObject({
          exitCode: EXIT_CODE.SUCCESS,
          output: { activationId, license: { machineLimit: toLimit, machinesUsed: toLimit, tier: to }, result: CLI_RESULT.LICENSE_ACTIVE },
        })
      })

      await test.step("a refund of the upgrade returns the lower tier and its limit, and the key still works", async () => {
        await refundOrder(upgrade)
        await expect(async () => {
          expect(await orderLicenseKey({ orderId: order.id, userId: buyer.userId })).toMatchObject({
            limit_activations: fromLimit,
            status: POLAR_LICENSE_KEY_STATUS.GRANTED,
          })
          await pages.appPage.open(ROUTES.APP.LICENSE)
          await expect(licenceTier({ page, tier: from })).toBeVisible()
        }).toPass({ timeout: WEBHOOK_TIMEOUT_MS })
        await showLicenseKey(page)
        await expect(page.getByText(LICENCE_KEY)).toHaveText(key)
        await expect(page.getByText(usage({ tier: from, used: toLimit }), { exact: true })).toBeVisible()
        await expect(page.getByRole("link", { name: upgradeName })).toBeVisible()
        const orders = await accountOrders(buyer.userId)
        expect(Object.fromEntries(orders.map(({ id, status }) => [id, status]))).toEqual({
          [order.id]: POLAR_ORDER_STATUS.PAID,
          [upgrade.id]: POLAR_ORDER_STATUS.REFUNDED,
        })

        expect(await runCli({ inputs: [CLI_COMMAND.WHOAMI], machine: workstation })).toMatchObject({
          exitCode: EXIT_CODE.SUCCESS,
          output: {
            activationId,
            license: { machineLimit: fromLimit, machinesUsed: toLimit, tier: from },
            result: CLI_RESULT.LICENSE_ACTIVE,
          },
        })
        expect(await runCli({ inputs: [CLI_COMMAND.ACTIVATE], machine: overflow })).toMatchObject(
          limitReached({ machinesUsed: toLimit, tier: from }),
        )
      })

      await test.step("a refund of the first order stops the key", async () => {
        await refundOrder(order)
        await expect(async () => {
          await pages.appPage.open(ROUTES.APP.LICENSE)
          await expect(page.getByText(REFUNDED_NOTICE)).toBeVisible()
        }).toPass({ timeout: WEBHOOK_TIMEOUT_MS })

        expect(await runCli({ inputs: [CLI_COMMAND.WHOAMI], machine: workstation })).toMatchObject({
          exitCode: EXIT_CODE.NO_PERMISSION,
          output: { reason: CLI_ERROR.LICENSE_REFUNDED },
        })
        expect(await storedCredentials(workstation)).toBeUndefined()
      })
    },
  )
}
