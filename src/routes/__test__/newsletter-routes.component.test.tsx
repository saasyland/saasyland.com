import { act, cleanup, screen, within } from "@testing-library/react"
import { describe, expect, it, onTestFinished, vi } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { NEWSLETTER_SUBSCRIBER } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.constants"
import { confirmNewsletterSubscriptionMutation } from "~/src/modules/newsletter-subscriber/use-cases/confirm-newsletter-subscription"
import { unsubscribeFromNewsletterMutation } from "~/src/modules/newsletter-subscriber/use-cases/unsubscribe-from-newsletter"

import { Route as ConfirmRoute } from "~/src/routes/_site._marketing.newsletter.confirm"
import { Route as UnsubscribeRoute } from "~/src/routes/_site._marketing.newsletter.unsubscribe"

import { startPageLeaving } from "~/src/lib/browser/__test__/fixtures/page-leaving"
import { MISSING_CHUNK } from "~/src/lib/browser/__test__/fixtures/stale-build"
import { renderPage } from "~/src/lib/testing/render/page"

import commonMessages from "~/messages/pl-PL/common.json"
import spinnerMessages from "~/messages/pl-PL/components.shadcn.spinner.json"
import errorMessages from "~/messages/pl-PL/errors.json"
import confirmMessages from "~/messages/pl-PL/pages.newsletter.confirm.json"
import unsubscribeMessages from "~/messages/pl-PL/pages.newsletter.unsubscribe.json"
import { ROUTES } from "~/src/routes"

const TOKEN = "a".repeat(NEWSLETTER_SUBSCRIBER.TOKEN_LENGTH)

const CONFIRM_LINK = `${ROUTES.NEWSLETTER.CONFIRM}?token=${TOKEN}`

const UNSUBSCRIBE_LINK = `${ROUTES.NEWSLETTER.UNSUBSCRIBE}?token=${TOKEN}`

const MALFORMED = ["", "?token=short", "?status=unknown"]

const HOME = "/pl-PL"

const open = (path: string) => renderPage({ locale: I18N.SUPPORTED_LOCALE.PL_PL, path })

const confirming = () => vi.spyOn(confirmNewsletterSubscriptionMutation, "mutationFn")

const unsubscribing = () => vi.spyOn(unsubscribeFromNewsletterMutation, "mutationFn")

const title = (name: string) => screen.findByRole("heading", { level: 1, name })

describe("the newsletter confirmation page", () => {
  it("only asks to confirm when the link is prefetched or opened, so a mail scanner cannot subscribe anyone", async () => {
    const confirm = confirming()
    const { router } = await open(ROUTES.LICENCE)

    await act(() => router.preloadRoute({ search: { token: TOKEN }, to: ROUTES.NEWSLETTER.CONFIRM }))
    await act(() => router.navigate({ search: { token: TOKEN }, to: ROUTES.NEWSLETTER.CONFIRM }))

    await expect(title(confirmMessages.prompt.title)).resolves.toBeVisible()
    expect(screen.getByRole("button", { name: confirmMessages.prompt.action })).toBeEnabled()
    expect(confirm).not.toHaveBeenCalled()
  })

  it("confirms on press and replaces the token in the URL with the result", async () => {
    const confirm = confirming().mockResolvedValue({ confirmed: true })
    const { router, user } = await open(CONFIRM_LINK)

    await user.click(screen.getByRole("button", { name: confirmMessages.prompt.action }))

    await expect(title(confirmMessages.confirmed.title)).resolves.toBeVisible()
    expect(confirm).toHaveBeenCalledExactlyOnceWith({ token: TOKEN }, expect.anything())
    expect(router.state.location.searchStr).toBe(`?status=${NEWSLETTER_SUBSCRIBER.CONFIRMATION_STATUS.CONFIRMED}`)
    expect(within(screen.getByRole("main")).getByRole("link")).toHaveAttribute("href", HOME)
  })

  it("shows the spent-link page when the token was already used or has expired", async () => {
    confirming().mockResolvedValue({ confirmed: false })
    const { router, user } = await open(CONFIRM_LINK)

    await user.click(screen.getByRole("button", { name: confirmMessages.prompt.action }))

    await expect(title(confirmMessages.expired.title)).resolves.toBeVisible()
    expect(router.state.location.searchStr).toBe("")
    expect(screen.getByRole("link", { name: commonMessages.backHome })).toHaveAttribute("href", HOME)
  })

  it("keeps the confirmed result on reload without calling the server again", async () => {
    const confirm = confirming()

    await open(`${ROUTES.NEWSLETTER.CONFIRM}?status=${NEWSLETTER_SUBSCRIBER.CONFIRMATION_STATUS.CONFIRMED}`)

    await expect(title(confirmMessages.confirmed.title)).resolves.toBeVisible()
    expect(confirm).not.toHaveBeenCalled()
  })

  it.each(MALFORMED)("shows a malformed link as spent without asking: %s", async (search) => {
    await open(`${ROUTES.NEWSLETTER.CONFIRM}${search}`)

    await expect(title(confirmMessages.expired.title)).resolves.toBeVisible()
    expect(within(screen.getByRole("main")).queryByRole("button")).toBeNull()
  })

  it("explains a failure next to the button and confirms on the next press", async () => {
    const confirm = confirming().mockRejectedValueOnce(new Error(ERROR_CODES.TOO_MANY_REQUESTS.code)).mockResolvedValue({ confirmed: true })
    const { user } = await open(CONFIRM_LINK)
    const button = screen.getByRole("button", { name: confirmMessages.prompt.action })

    await user.click(button)

    await expect(screen.findByRole("alert")).resolves.toHaveTextContent(errorMessages.codes.TOO_MANY_REQUESTS)

    await user.click(button)

    await expect(title(confirmMessages.confirmed.title)).resolves.toBeVisible()
    expect(confirm).toHaveBeenCalledTimes(2)
  })

  it("announces progress and ignores further presses until the server answers", async () => {
    const confirm = confirming().mockReturnValue(Promise.withResolvers<never>().promise)
    const { user } = await open(CONFIRM_LINK)
    const button = screen.getByRole("button", { name: confirmMessages.prompt.action })

    await user.click(button)
    await user.click(button)

    expect(button).toHaveAttribute("aria-disabled", "true")
    expect(within(button).getByRole("status", { name: spinnerMessages.loading })).toBeInTheDocument()
    expect(confirm).toHaveBeenCalledOnce()
  })
})

describe("the newsletter unsubscribe page", () => {
  it("only asks to unsubscribe when the link is prefetched or opened", async () => {
    const unsubscribe = unsubscribing()
    const { router } = await open(ROUTES.LICENCE)

    await act(() => router.preloadRoute({ search: { token: TOKEN }, to: ROUTES.NEWSLETTER.UNSUBSCRIBE }))
    await act(() => router.navigate({ search: { token: TOKEN }, to: ROUTES.NEWSLETTER.UNSUBSCRIBE }))

    await expect(title(unsubscribeMessages.prompt.title)).resolves.toBeVisible()
    expect(unsubscribe).not.toHaveBeenCalled()
  })

  it("unsubscribes on press and keeps the result after a reload without repeating it", async () => {
    const unsubscribe = unsubscribing().mockResolvedValue({ unsubscribed: true })
    const { router, user } = await open(UNSUBSCRIBE_LINK)

    await user.click(screen.getByRole("button", { name: unsubscribeMessages.prompt.action }))

    await expect(title(unsubscribeMessages.success.title)).resolves.toBeVisible()
    expect(router.state.location.searchStr).toBe(`?status=${NEWSLETTER_SUBSCRIBER.UNSUBSCRIBE_STATUS.SUCCESS}`)

    cleanup()
    await open(router.state.location.href)

    await expect(title(unsubscribeMessages.success.title)).resolves.toBeVisible()
    expect(unsubscribe).toHaveBeenCalledExactlyOnceWith({ token: TOKEN }, expect.anything())
  })

  it.each(MALFORMED)("shows a malformed link as an error without asking: %s", async (search) => {
    await open(`${ROUTES.NEWSLETTER.UNSUBSCRIBE}${search}`)

    await expect(title(unsubscribeMessages.error.title)).resolves.toBeVisible()
    expect(within(screen.getByRole("main")).queryByRole("button")).toBeNull()
  })

  it("explains a failure next to the button and unsubscribes on the next press", async () => {
    const unsubscribe = unsubscribing().mockRejectedValueOnce(new Error("Connection failed")).mockResolvedValue({ unsubscribed: true })
    const { user } = await open(UNSUBSCRIBE_LINK)
    const button = screen.getByRole("button", { name: unsubscribeMessages.prompt.action })

    await user.click(button)

    await expect(screen.findByRole("alert")).resolves.toHaveTextContent(errorMessages.codes.INTERNAL_ERROR)

    await user.click(button)

    await expect(title(unsubscribeMessages.success.title)).resolves.toBeVisible()
    expect(unsubscribe).toHaveBeenCalledTimes(2)
  })

  it("announces progress and ignores further presses until the server answers", async () => {
    const unsubscribe = unsubscribing().mockReturnValue(Promise.withResolvers<never>().promise)
    const { user } = await open(UNSUBSCRIBE_LINK)
    const button = screen.getByRole("button", { name: unsubscribeMessages.prompt.action })

    await user.click(button)
    await user.click(button)

    expect(button).toHaveAttribute("aria-disabled", "true")
    expect(within(button).getByRole("status", { name: spinnerMessages.loading })).toBeInTheDocument()
    expect(unsubscribe).toHaveBeenCalledOnce()
  })
})

describe.each([
  { heading: confirmMessages.error.title, path: CONFIRM_LINK, route: ConfirmRoute },
  { heading: unsubscribeMessages.error.title, path: UNSUBSCRIBE_LINK, route: UnsubscribeRoute },
])("the page at $path that cannot load", ({ heading, path, route }) => {
  it("shows its error page and changes nothing", async () => {
    vi.spyOn(console, "error").mockReturnValue()
    vi.spyOn(console, "warn").mockReturnValue()
    vi.spyOn(route.options, "component").mockImplementation(() => {
      throw new Error("The page could not be shown")
    })
    const confirm = confirming()
    const unsubscribe = unsubscribing()

    await open(path)

    await expect(title(heading)).resolves.toBeVisible()
    expect(confirm).not.toHaveBeenCalled()
    expect(unsubscribe).not.toHaveBeenCalled()
  })

  it("hands code that a newer deploy removed to DefaultError, which claims a reload of the page", async () => {
    startPageLeaving()
    vi.spyOn(console, "error").mockReturnValue()
    vi.spyOn(console, "warn").mockReturnValue()
    vi.spyOn(route.options, "component").mockImplementation(() => {
      throw MISSING_CHUNK
    })
    onTestFinished(() => {
      sessionStorage.clear()
    })

    await open(path)

    await vi.waitFor(() => {
      expect(Object.keys(sessionStorage).filter((key) => key.startsWith("stale-build-reload:"))).toHaveLength(1)
    })

    expect(document.querySelector("[data-slot=default-error]")).toBeInTheDocument()
    expect(screen.queryByRole("heading", { level: 1, name: heading })).toBeNull()
  })
})
