import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { TIME } from "~/src/modules/_core/constants/time"
import { INVITATION } from "~/src/modules/invitation/invitation.constants"

import { TEST_ADMIN } from "~/e2e/data/accounts"
import { literal } from "~/e2e/data/seed"
import { TABLE_ROWS } from "~/e2e/data/table-rows"
import type { E2e } from "~/e2e/e2e.types"

const INVITATIONS = [
  {
    email: "seeded.invitation.for.a.rather.long.address@example.test",
    expiresAt: Date.UTC(2099, 0, 1),
    id: "test-invitation",
    role: AUTH.ROLE.CUSTOMER,
    sentAt: Date.UTC(2026, 10, 20, 9),
  },
  ...TABLE_ROWS.map(({ date, email, slug }) => ({
    email,
    expiresAt: date + TIME.MILLISECONDS_PER_DAY,
    id: slug,
    role: AUTH.ROLE.EDITOR,
    sentAt: date,
  })),
]

export const teamSeed = (): Promise<E2e["seed"]> =>
  Promise.resolve({
    objects: [],
    statements: INVITATIONS.map(
      ({ email, expiresAt, id, role, sentAt }, index) =>
        `INSERT INTO invitation (id, email, role, locale, token_hash, invited_by, sent_at, expires_at) VALUES (${literal(id)}, ${literal(email)}, ${literal(role)}, ${literal(I18N.DEFAULT_LOCALE)}, ${literal(String(index).repeat(INVITATION.TOKEN_LENGTH))}, ${literal(TEST_ADMIN.id)}, ${sentAt}, ${expiresAt}) ON CONFLICT(id) DO NOTHING;`,
    ),
  })
