import { API_BASE_PATH, API_ENDPOINT, LICENSE_PAGE_PATH, ROUTE_PARAMETER } from "@saasyland/stack/api"
import { describe, expect, it } from "vite-plus/test"

import { licenseApiHandlers } from "~/src/modules/license/license.api"
import { LICENSE } from "~/src/modules/license/license.constants"

import { Route as UnknownPathRoute } from "~/src/routes/api/cli.v1.$"
import { Route as ActivationsRoute } from "~/src/routes/api/cli.v1.activations"
import { Route as ActivationRoute } from "~/src/routes/api/cli.v1.activations.$activationId"
import { Route as BundlesRoute } from "~/src/routes/api/cli.v1.activations.$activationId.bundles"
import { Route as LicenseRoute } from "~/src/routes/api/cli.v1.license"

import { codeUnitOrder } from "~/src/lib/collections/sort-order"

import { getRouter } from "~/src/router"
import { ROUTES } from "~/src/routes"

const ACTIVATION_ID = crypto.randomUUID()
const CONTRACT_SEGMENT = `:${ROUTE_PARAMETER.ACTIVATION_ID}`
const FILE_ROUTE_SEGMENT = `$${ROUTE_PARAMETER.ACTIVATION_ID}`

const CONTRACT_ROUTES = [
  { endpoint: API_ENDPOINT.LICENSE, name: "LICENSE", params: {}, route: LicenseRoute },
  { endpoint: API_ENDPOINT.ACTIVATE, name: "ACTIVATE", params: {}, route: ActivationsRoute },
  { endpoint: API_ENDPOINT.VALIDATE, name: "VALIDATE", params: { [ROUTE_PARAMETER.ACTIVATION_ID]: ACTIVATION_ID }, route: ActivationRoute },
  { endpoint: API_ENDPOINT.BUNDLE, name: "BUNDLE", params: { [ROUTE_PARAMETER.ACTIVATION_ID]: ACTIVATION_ID }, route: BundlesRoute },
  {
    endpoint: API_ENDPOINT.DEACTIVATE,
    name: "DEACTIVATE",
    params: { [ROUTE_PARAMETER.ACTIVATION_ID]: ACTIVATION_ID },
    route: ActivationRoute,
  },
]

const UNKNOWN_PATHS = ["/", ROUTES.LICENCE, `/activations/${ACTIVATION_ID}/bundles/latest`, "/v2/license"]

const requestPath = (route: string): string => `${API_BASE_PATH}${route}`.replace(CONTRACT_SEGMENT, ACTIVATION_ID)

const fileRoutePath = (route: string): string => `${API_BASE_PATH}${route}`.replace(CONTRACT_SEGMENT, FILE_ROUTE_SEGMENT)

describe("the CLI licence API", () => {
  it.each(CONTRACT_ROUTES)(
    "routes the contract's $name path to its route file with the contract's parameters",
    ({ endpoint, params, route }) => {
      const [, routeParams, foundRoute] = getRouter().getMatchedRoutes(requestPath(endpoint.route))

      expect(foundRoute).toBe(route)
      expect(foundRoute?.fullPath).toBe(fileRoutePath(endpoint.route))
      expect({ ...routeParams }).toStrictEqual(params)
    },
  )

  it("serves exactly the endpoints that LICENSE.API.ENDPOINTS lists for the docs", () => {
    expect(CONTRACT_ROUTES.map(({ name }) => name)).toStrictEqual([...LICENSE.API.ENDPOINTS])
  })

  it("serves every endpoint of the contract", () => {
    expect([...LICENSE.API.ENDPOINTS].toSorted(codeUnitOrder)).toStrictEqual(Object.keys(API_ENDPOINT).toSorted(codeUnitOrder))
  })

  it("answers each contract method with its licence API handler and no other method", () => {
    expect(LicenseRoute.options.server?.handlers).toStrictEqual({ [API_ENDPOINT.LICENSE.method]: licenseApiHandlers.license })
    expect(ActivationsRoute.options.server?.handlers).toStrictEqual({ [API_ENDPOINT.ACTIVATE.method]: licenseApiHandlers.activate })
    expect(ActivationRoute.options.server?.handlers).toStrictEqual({
      [API_ENDPOINT.DEACTIVATE.method]: licenseApiHandlers.deactivate,
      [API_ENDPOINT.VALIDATE.method]: licenseApiHandlers.validate,
    })
    expect(BundlesRoute.options.server?.handlers).toStrictEqual({ [API_ENDPOINT.BUNDLE.method]: licenseApiHandlers.bundle })
  })

  it.each(UNKNOWN_PATHS)("routes %s, a path the contract does not name, to the route that answers the contract's error", (path) => {
    const [matchedRoutes] = getRouter().getMatchedRoutes(`${API_BASE_PATH}${path}`)

    expect(matchedRoutes.at(-1)).toBe(UnknownPathRoute)
  })

  it("answers every method on a path the contract does not name with the licence API's error", () => {
    expect(UnknownPathRoute.options.server?.handlers).toStrictEqual({ ANY: licenseApiHandlers.unknown })
  })

  it("sends the CLI to the licence page this app serves", () => {
    expect(LICENSE_PAGE_PATH).toBe(ROUTES.APP.LICENSE)
  })
})
