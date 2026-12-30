import { Banknote, GraduationCap, MailPlus, ReceiptText, UserPlus } from "lucide-react"

import type { Dashboard } from "~/src/modules/_core/types/dashboard"
import { newLearnersQuery } from "~/src/modules/lesson-progress/use-cases/get-new-learners"
import { newSubscribersQuery } from "~/src/modules/newsletter-subscriber/use-cases/get-new-subscribers"
import { revenueQuery } from "~/src/modules/order/use-cases/get-revenue"
import { userSignupsQuery } from "~/src/modules/user/use-cases/get-user-signups"

import { NewLearnersStat } from "~/src/presentation/components/custom/admin/courses/new-learners-stat"
import { SignupsStat } from "~/src/presentation/components/custom/admin/dashboard/signups-stat"
import { NewSubscribersStat } from "~/src/presentation/components/custom/admin/newsletter/new-subscribers-stat"
import { NetRevenueStat } from "~/src/presentation/components/custom/admin/payments/net-revenue-stat"
import { PaidOrdersStat } from "~/src/presentation/components/custom/admin/payments/paid-orders-stat"

import { ROUTES } from "~/src/routes"

export const DASHBOARD_STATS: readonly Dashboard["stat"][] = [
  {
    Value: NetRevenueStat,
    icon: Banknote,
    label: "dashboard.payments.netRevenue",
    permission: { order: ["read"] },
    prefetch: ({ period, queryClient }) => queryClient.query({ ...revenueQuery({ period }), staleTime: "static" }),
    to: ROUTES.ADMIN.ORDERS.INDEX,
  },
  {
    Value: PaidOrdersStat,
    icon: ReceiptText,
    label: "dashboard.payments.paidOrders",
    permission: { order: ["read"] },
    prefetch: ({ period, queryClient }) => queryClient.query({ ...revenueQuery({ period }), staleTime: "static" }),
    to: ROUTES.ADMIN.ORDERS.INDEX,
  },
  {
    Value: SignupsStat,
    icon: UserPlus,
    label: "dashboard.auth.signups.title",
    permission: { user: ["list"] },
    prefetch: ({ period, queryClient }) => queryClient.query({ ...userSignupsQuery({ period }), staleTime: "static" }),
    to: ROUTES.ADMIN.USERS.ALL,
  },
  {
    Value: NewLearnersStat,
    icon: GraduationCap,
    label: "dashboard.courses.newLearners",
    permission: { course: ["read"] },
    prefetch: ({ period, queryClient }) => queryClient.query({ ...newLearnersQuery({ period }), staleTime: "static" }),
    to: ROUTES.ADMIN.COURSES.INDEX,
  },
  {
    Value: NewSubscribersStat,
    icon: MailPlus,
    label: "dashboard.newsletter.newSubscribers",
    permission: { newsletter: ["read"] },
    prefetch: ({ period, queryClient }) => queryClient.query({ ...newSubscribersQuery({ period }), staleTime: "static" }),
    to: ROUTES.ADMIN.NEWSLETTER.INDEX,
  },
]
