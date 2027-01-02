import { defineConfig } from "react-doctor/api"

export default defineConfig({
  blocking: "warning",
  ignore: {
    overrides: [
      {
        files: [
          "src/hooks/auth/use-link-social-account.ts",
          "src/hooks/auth/use-sign-in-request.ts",
          "src/hooks/auth/use-social-sign-in.ts",
          "src/presentation/components/custom/billing/customer-portal-button.tsx",
        ],
        rules: ["react-doctor/query-mutation-missing-invalidation"],
      },
      { files: ["src/lib/seo/seo.ts"], rules: ["react-doctor/js-hoist-intl"] },
      { files: ["src/modules/invitation/use-cases/accept-invitation.ts"], rules: ["react-doctor/server-sequential-independent-await"] },
      {
        files: ["src/presentation/components/custom/admin/dashboard/time-series-bars.tsx", "src/presentation/components/shadcn/chart.tsx"],
        rules: ["react-doctor/prefer-dynamic-import"],
      },
      {
        files: ["src/presentation/components/custom/blog/post-share.tsx"],
        rules: ["react-doctor/no-unguarded-browser-global-in-render-or-hook-init"],
      },
    ],
  },
  noScore: true,
  rootDir: "../../..",
  rules: {
    // Upstream: https://github.com/millionco/react-doctor/issues/2889
    "react-doctor/tanstack-start-get-mutation": "off",
  },
  supplyChain: { enabled: false },
})
