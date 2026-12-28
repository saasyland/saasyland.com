import { cva } from "class-variance-authority"

export const ctaVariants = cva(
  "inline-flex h-11 items-center justify-center gap-1.5 rounded-md px-5 text-body-sm duration-200 ease-exp focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-ring active:translate-y-px",
  {
    defaultVariants: {
      variant: "primary",
    },
    variants: {
      variant: {
        primary: "bg-primary font-semibold text-primary-foreground transition-[background-color,translate] hover:bg-primary/88",
        secondary:
          "group border border-border bg-card/60 font-medium text-foreground transition-[background-color,border-color,translate] hover:bg-muted",
      },
    },
  },
)
