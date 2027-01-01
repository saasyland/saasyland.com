import type { APIRequestContext, Page, PlaywrightWorkerArgs, Request } from "@playwright/test"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { HTTP } from "~/src/modules/_core/constants/http"
import type { User } from "~/src/modules/user/user.types"

import { TEST_ADMIN, TEST_PASSWORD } from "~/e2e/data/accounts"
import type { E2e } from "~/e2e/e2e.types"
import { clientHeaders } from "~/e2e/fixtures/address"
import { expect, readSession, signInThroughTheApi, test } from "~/e2e/fixtures/auth"
import { cardTitled } from "~/e2e/fixtures/cards"
import { expectVerificationEmail } from "~/e2e/fixtures/emails"
import { SERVER_FUNCTION_PATH, headersWithoutCookies, serverErrorCode } from "~/e2e/fixtures/server-functions"
import { accountDetail, banUser, chooseUserAction, createUser, reloadProfile, userActions, usersTable } from "~/e2e/fixtures/users"
import gridMessages from "~/messages/en-US/components.custom.data-grid.json" with { type: "json" }
import usersMessages from "~/messages/en-US/pages.admin.users.json" with { type: "json" }
import { ROUTES } from "~/src/routes"

const NEW_PASSWORD = "AdminChosenPassword789!"

const isServerWrite = ({ pathname }: URL): boolean => pathname.startsWith(SERVER_FUNCTION_PATH) || pathname.startsWith(ROUTES.API.AUTH.BASE)

interface ServerCall {
  readonly body: Buffer | null
  readonly headers: Readonly<Record<string, string>>
  readonly method: string
  readonly url: string
}

const serverCallOf = (request: Request): ServerCall => ({
  body: request.postDataBuffer(),
  headers: headersWithoutCookies(request),
  method: request.method(),
  url: request.url(),
})

const carries = ({ marker, request }: { readonly marker: string; readonly request: Request }): boolean =>
  decodeURIComponent(request.url()).includes(marker) || (request.postData() ?? "").includes(marker)

const recordReads = async ({
  act,
  marker,
  page,
}: {
  readonly act: () => Promise<void>
  readonly marker: string
  readonly page: Page
}): Promise<ServerCall[]> => {
  const calls: ServerCall[] = []
  const record = (request: Request): void => {
    if (request.method() === "GET" && request.url().includes(SERVER_FUNCTION_PATH) && carries({ marker, request })) {
      calls.push(serverCallOf(request))
    }
  }
  page.on("request", record)
  await act()
  page.off("request", record)
  expect(calls.length, `a read that carries ${marker}`).toBeGreaterThan(0)

  return calls
}

const interceptMutation = async ({
  act,
  marker,
  page,
}: {
  readonly act: () => Promise<void>
  readonly marker: string
  readonly page: Page
}): Promise<ServerCall> => {
  const intercepted = Promise.withResolvers<ServerCall>()
  await page.route(isServerWrite, async (route) => {
    if (route.request().method() === "POST" && carries({ marker, request: route.request() })) {
      intercepted.resolve(serverCallOf(route.request()))
      await route.abort()

      return
    }

    await route.fallback()
  })
  await act()
  const call = await intercepted.promise
  await page.unroute(isServerWrite)

  return call
}

const expectRefusal = async ({
  origin,
  refusal: { code, status },
  requester,
  serverCall: { body, headers: sent, method, url },
  who,
}: {
  readonly origin: string
  readonly refusal: { readonly code: string; readonly status: number }
  readonly requester: APIRequestContext
  readonly serverCall: ServerCall
  readonly who: string
}): Promise<void> => {
  const response = await requester.fetch(url, { headers: { ...sent, origin }, method, ...(body ? { data: body } : {}) })
  const answer = url.includes(SERVER_FUNCTION_PATH) ? await serverErrorCode(response) : response.status()
  expect([code, status], `${method} ${url} ${who}`).toContain(answer)
}

const verifiedRequest = async ({
  email,
  origin,
  playwright,
  request,
}: {
  readonly origin: string
  readonly email: User["select"]["email"]
  readonly playwright: PlaywrightWorkerArgs["playwright"]
  readonly request: APIRequestContext
}): Promise<APIRequestContext> => {
  const context = await playwright.request.newContext({ baseURL: origin, extraHTTPHeaders: { ...clientHeaders(), Origin: origin } })
  const unverified = await context.post(`${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.SIGN_IN_EMAIL}`, {
    data: { email, password: TEST_PASSWORD },
  })
  expect(unverified.status()).toBe(HTTP.STATUS.FORBIDDEN)
  const link = await expectVerificationEmail({ recipient: email, request })
  const response = await context.get(link.toString())
  expect(response.ok()).toBe(true)

  return context
}

const REFUSED_PROBE = "Refused Probe"
const NO_PERMISSION = { code: ERROR_CODES.FORBIDDEN.code, status: HTTP.STATUS.FORBIDDEN }
const NO_SESSION = { code: ERROR_CODES.UNAUTHORIZED.code, status: HTTP.STATUS.UNAUTHORIZED }

interface Refusal extends AsyncDisposable {
  readonly attacker: E2e["createdUser"]
  readonly customer: APIRequestContext
  readonly origin: string
  readonly probe: E2e["createdUser"]
  readonly probeSession: APIRequestContext
  readonly visitor: APIRequestContext
}

const prepareRefusal = async ({
  origin,
  page,
  playwright,
  request,
}: {
  readonly origin: string
  readonly page: Page
  readonly playwright: PlaywrightWorkerArgs["playwright"]
  readonly request: APIRequestContext
}): Promise<Refusal> => {
  await page.setExtraHTTPHeaders(clientHeaders())
  await signInThroughTheApi({ email: TEST_ADMIN.email, origin, request: page.request })
  const [attacker, probe] = await Promise.all([
    createUser({ name: "Refused Customer", origin, request: page.request }),
    createUser({ name: REFUSED_PROBE, origin, request: page.request }),
  ])
  const [probeSession, customer, visitor] = await Promise.all([
    verifiedRequest({ email: probe.email, origin, playwright, request }),
    verifiedRequest({ email: attacker.email, origin, playwright, request }),
    playwright.request.newContext({ baseURL: origin }),
  ])

  return {
    [Symbol.asyncDispose]: async () => {
      await Promise.all([probeSession.dispose(), customer.dispose(), visitor.dispose()])
    },

    attacker,
    customer,
    origin,
    probe,
    probeSession,
    visitor,
  }
}

const expectRefused = async ({
  calls,
  refusal: { customer, origin, visitor },
}: {
  readonly calls: readonly ServerCall[]
  readonly refusal: Refusal
}): Promise<void> => {
  await Promise.all(
    calls.flatMap((call) => [
      expectRefusal({ origin, refusal: NO_PERMISSION, requester: customer, serverCall: call, who: "as a customer" }),
      expectRefusal({ origin, refusal: NO_SESSION, requester: visitor, serverCall: call, who: "signed out" }),
    ]),
  )
}

const expectSignedIn = async ({
  email,
  session,
}: {
  readonly email: User["select"]["email"]
  readonly session: APIRequestContext
}): Promise<void> => {
  expect(await readSession(session)).toMatchObject({ user: { email } })
}

test("a customer and a signed-out visitor are refused the user list, a user's profile and adding a user, and nothing changes", async ({
  appPage,
  origin,
  page,
  playwright,
  request,
}) => {
  await using refusal = await prepareRefusal({ origin, page, playwright, request })
  const { probe } = refusal
  const refusedEmail = `refused.${crypto.randomUUID()}@example.test`

  await appPage.open(ROUTES.ADMIN.USERS.ALL)
  const list = await recordReads({
    act: async () => {
      await page.getByRole("searchbox", { name: usersMessages.table.search }).fill(probe.email)
      await expect(usersTable(page).locator("tbody tr")).toHaveCount(1)
    },

    marker: probe.email,
    page,
  })
  const create = await interceptMutation({
    act: async () => {
      await page.getByRole("button", { exact: true, name: "Add user" }).click()
      const dialog = page.getByRole("dialog", { name: "Add user" })
      await dialog.getByRole("textbox", { name: "Name" }).fill("Refused Newcomer")
      await dialog.getByRole("textbox", { name: "Email" }).fill(refusedEmail)
      await dialog.getByLabel("Password").fill(TEST_PASSWORD)
      await dialog.getByRole("button", { exact: true, name: "Add user" }).click()
      await page.keyboard.press("Escape")
      await expect(dialog).toHaveCount(0)
    },

    marker: refusedEmail,
    page,
  })
  const read = await recordReads({
    act: async () => {
      await usersTable(page).getByRole("link", { name: REFUSED_PROBE }).click()
      await expect(page).toHaveURL(new RegExp(`/admin/users/${probe.id}$`, "u"))
      await appPage.waitForAppReady()
      await expect(cardTitled({ page, title: "Sessions" }).getByRole("listitem")).toHaveCount(1)
    },

    marker: probe.id,
    page,
  })

  await expectRefused({ calls: [...list, ...read, create], refusal })

  await appPage.open(ROUTES.ADMIN.USERS.ALL)
  await page.getByRole("searchbox", { name: usersMessages.table.search }).fill(refusedEmail)
  await expect(page.getByRole("status").filter({ hasText: gridMessages.empty.filteredTitle })).toBeVisible()
})

test("a customer and a signed-out visitor are refused editing a user, changing their role, banning, unbanning and resetting their password, and nothing changes", async ({
  appPage,
  origin,
  page,
  playwright,
  request,
}) => {
  await using refusal = await prepareRefusal({ origin, page, playwright, request })
  const { probe, probeSession, visitor } = refusal
  const banned = await createUser({ name: "Refused Banned Customer", origin, request: page.request })
  await banUser({ origin, request: page.request, userId: banned.id })

  const stopped = await test.step("stop the admin's edit, role change, ban and password reset on their way to the server", async () => {
    await appPage.open(`${ROUTES.ADMIN.USERS.INDEX}/${probe.id}`)
    const update = await interceptMutation({
      act: async () => {
        await chooseUserAction({ action: "Edit user", name: REFUSED_PROBE, page })
        const edit = page.getByRole("dialog", { name: "Edit user" })
        await edit.getByRole("textbox", { name: "Name" }).fill("Renamed Probe")
        await edit.getByRole("button", { exact: true, name: "Save" }).click()
        await page.keyboard.press("Escape")
        await expect(edit).toHaveCount(0)
      },

      marker: probe.id,
      page,
    })
    const role = await interceptMutation({
      act: async () => {
        await userActions({ name: REFUSED_PROBE, page }).click()
        await page.getByRole("menuitem", { name: "Change role" }).click()
        await page.getByRole("menuitemradio", { name: "Admin" }).click()
      },

      marker: probe.id,
      page,
    })
    const ban = await interceptMutation({
      act: async () => {
        await chooseUserAction({ action: "Ban user", name: REFUSED_PROBE, page })
        const confirm = page.getByRole("alertdialog", { name: "Ban user?" })
        await confirm.getByRole("button", { name: "Ban user" }).click()
        await expect(confirm).toHaveCount(0)
      },

      marker: probe.id,
      page,
    })
    const password = await interceptMutation({
      act: async () => {
        await chooseUserAction({ action: "Reset password", name: REFUSED_PROBE, page })
        const dialog = page.getByRole("dialog", { name: "Reset password" })
        await dialog.getByLabel("New password").fill(NEW_PASSWORD)
        await dialog.getByRole("button", { name: "Reset password" }).click()
        await page.keyboard.press("Escape")
        await expect(dialog).toHaveCount(0)
      },

      marker: probe.id,
      page,
    })

    return [update, role, ban, password]
  })

  const unban = await test.step("stop the unban of a banned customer too", async () => {
    await appPage.open(`${ROUTES.ADMIN.USERS.INDEX}/${banned.id}`)

    return interceptMutation({
      act: async () => {
        await chooseUserAction({ action: "Unban user", name: "Refused Banned Customer", page })
      },

      marker: banned.id,
      page,
    })
  })

  await expectRefused({ calls: [...stopped, unban], refusal })

  await test.step("the banned customer is still banned, and the other keeps their name, role, session and password", async () => {
    await reloadProfile({ appPage, page })
    await expect(accountDetail({ label: "Status", page })).toHaveText("Banned")
    await appPage.open(`${ROUTES.ADMIN.USERS.INDEX}/${probe.id}`)
    await expect(page.getByRole("heading", { level: 2, name: REFUSED_PROBE })).toBeVisible()
    await expect(accountDetail({ label: "Role", page })).toHaveText("Customer")
    await expect(accountDetail({ label: "Status", page })).toHaveText("Active")
    await expectSignedIn({ email: probe.email, session: probeSession })
    const signIn = await visitor.post(`${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.SIGN_IN_EMAIL}`, {
      data: { email: probe.email, password: TEST_PASSWORD },
      headers: { ...clientHeaders(), Origin: origin },
    })
    expect(signIn.ok()).toBe(true)
  })
})

test("a customer and a signed-out visitor are refused impersonating a user, revoking their sessions and deleting them, and nothing changes", async ({
  appPage,
  origin,
  page,
  playwright,
  request,
}) => {
  await using refusal = await prepareRefusal({ origin, page, playwright, request })
  const { attacker, customer, probe, probeSession } = refusal

  await appPage.open(`${ROUTES.ADMIN.USERS.INDEX}/${probe.id}`)
  const impersonate = await interceptMutation({
    act: async () => {
      await chooseUserAction({ action: "Impersonate", name: REFUSED_PROBE, page })
    },

    marker: probe.id,
    page,
  })
  const sessions = cardTitled({ page, title: "Sessions" })
  const revokeSession = await interceptMutation({
    act: async () => {
      await sessions.getByRole("button", { exact: true, name: "Revoke" }).click()
    },

    marker: "sessionId",
    page,
  })
  const revokeSessions = await interceptMutation({
    act: async () => {
      await sessions.getByRole("button", { name: "Revoke all" }).click()
      const confirm = page.getByRole("alertdialog", { name: usersMessages.profile.sessions.revokeAllDialog.title })
      await confirm.getByRole("button", { name: "Revoke all" }).click()
      await expect(confirm).toHaveCount(0)
    },

    marker: probe.id,
    page,
  })
  const remove = await interceptMutation({
    act: async () => {
      await chooseUserAction({ action: "Delete user", name: REFUSED_PROBE, page })
      const confirm = page.getByRole("alertdialog", { name: "Delete user?" })
      await confirm.getByRole("button", { name: "Delete user" }).click()
      await expect(confirm).toHaveCount(0)
    },

    marker: probe.id,
    page,
  })

  await expectRefused({ calls: [impersonate, revokeSession, revokeSessions, remove], refusal })

  await reloadProfile({ appPage, page })
  await expect(page.getByRole("heading", { level: 2, name: REFUSED_PROBE })).toBeVisible()
  await expect(cardTitled({ page, title: "Sessions" }).getByRole("listitem")).toHaveCount(1)
  await expectSignedIn({ email: probe.email, session: probeSession })
  await expectSignedIn({ email: attacker.email, session: customer })
})
