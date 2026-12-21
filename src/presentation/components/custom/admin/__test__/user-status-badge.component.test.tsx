import { screen } from "@testing-library/react"
import { describe, expect, it } from "vite-plus/test"

import { USER_STATUS } from "~/src/modules/user/user.constants"

import { renderAdmin } from "~/src/presentation/components/custom/admin/__test__/fixtures"
import { UserStatusBadge } from "~/src/presentation/components/custom/admin/users/user-status-badge"

import usersMessages from "~/messages/en-US/pages.admin.users.json"

const labels = usersMessages.filters.status.options

describe("user status badge", () => {
  it.each([
    { status: USER_STATUS.ACTIVE, tone: "accent" },
    { status: USER_STATUS.BANNED, tone: "destructive" },
    { status: USER_STATUS.PENDING, tone: "warning" },
  ])("names the $status status in the $tone tone", ({ status, tone }) => {
    renderAdmin({ ui: <UserStatusBadge status={status} /> })

    expect(screen.getByText(labels[status])).toHaveAttribute("data-variant", tone)
  })
})
