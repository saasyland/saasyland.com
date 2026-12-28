const ISO_DATE_LENGTH = "YYYY-MM-DD".length

export const isoDate = (moment: Date | number | string): string => new Date(moment).toISOString().slice(0, ISO_DATE_LENGTH)
