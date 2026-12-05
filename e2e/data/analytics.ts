export const TEST_TRAFFIC = {
  countries: [
    { country: "PL", visits: 300 },
    { country: "DE", visits: 120 },
    { country: "", visits: 36 },
  ],
  pages: [
    { page: "/", views: 800 },
    { page: "/docs", views: 300 },
    { page: "/auth/sign-up", views: 134 },
  ],
  sources: [
    { campaign: "launch", source: "newsletter", visits: 200 },
    { campaign: "", source: "www.google.com", visits: 180 },
    { campaign: "", source: "", visits: 76 },
  ],
  totals: { checkouts: 9, signUps: 21, views: 1234, visits: 456 },
} as const
