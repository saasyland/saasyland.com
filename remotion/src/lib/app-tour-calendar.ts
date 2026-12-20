const TODAY = Date.UTC(2026, 11, 4, 9, 30)
const DAY = 86_400_000
const HOUR = 3_600_000

export const ago = ({ days, hours = 0 }: Readonly<{ days: number; hours?: number }>): number => TODAY - days * DAY - hours * HOUR
