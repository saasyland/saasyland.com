import {
  ChartLine,
  Globe,
  GraduationCap,
  Home,
  Mail,
  Newspaper,
  Package,
  ReceiptText,
  Settings,
  SquarePen,
  TicketPercent,
  Users,
  UsersRound,
} from "lucide-react"

import { NAVIGATION_GROUP } from "~/src/modules/_core/constants/navigation-group"
import type { AdminNavigation } from "~/src/modules/_core/types/admin-navigation"

import { ROUTES } from "~/src/routes"

export const ADMIN_NAVIGATION: AdminNavigation["navigation"] = {
  COMMAND_ACTIONS: [
    {
      icon: SquarePen,
      label: "navigation.courses.command.newCourse",
      permission: { course: ["read", "create"] },
      to: ROUTES.ADMIN.COURSES.CREATE,
    },
    { icon: Globe, label: "navigation.auth.command.viewSite", permission: { admin: ["access"] }, to: ROUTES.HOME },
  ],
  DASHBOARD_ACTIONS: [
    { icon: ReceiptText, label: "navigation.payments.dashboard.orders", permission: { order: ["read"] }, to: ROUTES.ADMIN.ORDERS.INDEX },
    {
      icon: UsersRound,
      label: "navigation.payments.dashboard.customers",
      permission: { order: ["read"], user: ["list"] },
      to: ROUTES.ADMIN.USERS.CUSTOMERS,
    },
  ],
  GROUPS: [
    {
      items: [
        { icon: Home, label: "navigation.auth.admin.dashboard", permission: { admin: ["access"] }, to: ROUTES.ADMIN.INDEX },
        {
          icon: ChartLine,
          label: "navigation.analytics.admin.analytics",
          permission: { analytics: ["read"], order: ["read"] },
          to: ROUTES.ADMIN.ANALYTICS,
        },
      ],
      key: NAVIGATION_GROUP.ADMIN.OVERVIEW,
    },
    {
      items: [
        {
          icon: Package,
          label: "navigation.products.admin.products",
          permission: { order: ["read"], product: ["read"] },
          to: ROUTES.ADMIN.PRODUCTS,
        },
        {
          icon: TicketPercent,
          label: "navigation.products.admin.discounts",
          permission: { product: ["read"] },
          to: ROUTES.ADMIN.DISCOUNTS,
        },
      ],
      key: NAVIGATION_GROUP.ADMIN.CATALOG,
    },
    {
      items: [
        { icon: ReceiptText, label: "navigation.payments.admin.orders", permission: { order: ["read"] }, to: ROUTES.ADMIN.ORDERS.INDEX },
      ],
      key: NAVIGATION_GROUP.ADMIN.SALES,
    },
    {
      items: [
        {
          breadcrumbs: [{ label: "navigation.courses.breadcrumbs.create", to: ROUTES.ADMIN.COURSES.CREATE }],
          icon: GraduationCap,
          label: "navigation.courses.admin.courses",
          permission: { course: ["read"] },
          to: ROUTES.ADMIN.COURSES.INDEX,
        },
        {
          breadcrumbs: [
            { label: "navigation.newsletter.breadcrumbs.compose", to: ROUTES.ADMIN.NEWSLETTER.COMPOSE },
            { label: "navigation.newsletter.tabs.issues", to: ROUTES.ADMIN.NEWSLETTER.ISSUES },
          ],
          icon: Mail,
          label: "navigation.newsletter.admin.newsletter",
          permission: { newsletter: ["read"] },
          to: ROUTES.ADMIN.NEWSLETTER.INDEX,
        },
        { icon: Newspaper, label: "navigation.post-editor.admin.blog", permission: { blog: ["read"] }, to: ROUTES.ADMIN.BLOG.INDEX },
      ],
      key: NAVIGATION_GROUP.ADMIN.CONTENT,
    },
    {
      items: [
        { icon: Users, label: "navigation.auth.admin.userManagement", permission: { user: ["list"] }, to: ROUTES.ADMIN.USERS.INDEX },
        { icon: Settings, label: "navigation.auth.admin.settings", permission: { admin: ["access"] }, to: ROUTES.ADMIN.SETTINGS },
      ],
      key: NAVIGATION_GROUP.ADMIN.ADMINISTRATION,
    },
  ],
  NEWSLETTER_TABS: [
    { label: "navigation.newsletter.tabs.subscribers", to: ROUTES.ADMIN.NEWSLETTER.INDEX },
    { label: "navigation.newsletter.tabs.issues", to: ROUTES.ADMIN.NEWSLETTER.ISSUES },
  ],
  USER_TABS: [
    { label: "navigation.auth.userTabs.allUsers", to: ROUTES.ADMIN.USERS.ALL },
    { label: "navigation.payments.userTabs.customers", to: ROUTES.ADMIN.USERS.CUSTOMERS },
    { label: "navigation.team.userTabs.invitations", to: ROUTES.ADMIN.USERS.INVITATIONS },
    { label: "navigation.auth.userTabs.auditLog", to: ROUTES.ADMIN.USERS.AUDIT_LOG },
  ],
}
