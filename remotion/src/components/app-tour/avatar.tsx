interface AvatarProps {
  readonly name: string
}

export function Avatar({ name }: AvatarProps) {
  return (
    <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-label font-semibold text-foreground">
      {name
        .split(" ")
        .map((part) => part.charAt(0))
        .join("")}
    </span>
  )
}
