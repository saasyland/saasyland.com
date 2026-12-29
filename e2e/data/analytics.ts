import { ROUTES } from "~/src/routes"

export const TEST_TRAFFIC = {
  countries: [
    { country: "PL", visits: 300 },
    { country: "DE", visits: 120 },
    { country: "", visits: 36 },
    { country: "FR", visits: 5 },
    { country: "ES", visits: 4 },
    { country: "JP", visits: 3 },
  ],
  pages: [
    { page: ROUTES.HOME, views: 800 },
    { page: ROUTES.DOCS.INDEX, views: 300 },
    { page: ROUTES.AUTH.SIGN_UP, views: 134 },
    { page: ROUTES.BLOG.INDEX, views: 30 },
    { page: ROUTES.COURSES.INDEX, views: 20 },
    { page: ROUTES.FEATURES, views: 10 },
  ],
  sources: [
    { campaign: "launch", source: "newsletter", visits: 200 },
    { campaign: "", source: "www.google.com", visits: 180 },
    { campaign: "", source: "", visits: 76 },
    { campaign: "", source: "www.bing.com", visits: 5 },
    { campaign: "", source: "duckduckgo.com", visits: 4 },
    { campaign: "spring", source: "newsletter", visits: 3 },
  ],
  totals: { checkouts: 9, signUps: 21, views: 1234, visits: 456 },
} as const
