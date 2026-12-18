export const mailtoUrl = ({ address, subject }: { readonly address: string; readonly subject: string }): string =>
  `mailto:${address}?subject=${encodeURIComponent(subject)}`
