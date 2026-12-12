export const mailtoUrl = (address: string, subject: string): string => `mailto:${address}?subject=${encodeURIComponent(subject)}`
