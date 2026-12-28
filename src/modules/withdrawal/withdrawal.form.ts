import type { Withdrawal } from "~/src/modules/withdrawal/withdrawal.types"

export const newWithdrawalValues = (): Withdrawal["withdrawalForm"] => ({ email: "", name: "", reference: "" })
