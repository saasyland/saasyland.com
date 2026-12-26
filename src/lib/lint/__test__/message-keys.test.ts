import { noConditionalMessageKey } from "~/src/lib/lint/message-keys"
import { createRuleTester } from "~/src/lib/testing/lib/rule-tester"

const ruleTester = createRuleTester()

const conditional = { messageId: "conditional" }

ruleTester.run("no-conditional-message-key", noConditionalMessageKey, {
  invalid: [
    { code: "const label = t(isPending ? 'submitting' : 'submit')", errors: [conditional] },
    { code: "const notice = t(isKnown ? 'sent' : 'sentIfAccount', { email })", errors: [conditional] },
    { code: "const entry = t.markup(isNew ? 'added' : 'changed', { link })", errors: [conditional] },
    { code: `const flag = t(\`booleans.\${isVerified ? 'yes' : 'no'}\`)`, errors: [conditional] },
    { code: "const status = tStatus(isOpen ? 'open' : 'closed')", errors: [conditional] },
  ],
  valid: [
    "const label = isPending ? t('submitting') : t('submit')",
    `const label = t(\`kinds.\${kind}\`)`,
    "const title = t(page.label)",
    "const total = t('total', { count: isPaid ? paid : open })",
    "const text = translate(isPending ? 'submitting' : 'submit')",
    "const now = t()",
  ],
})
