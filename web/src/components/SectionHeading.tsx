export function SectionHeading({
  index,
  title,
  sub,
}: {
  index: string
  title: string
  sub?: string
}) {
  return (
    <div className="mb-5 flex items-start gap-4">
      <span className="mt-1.5 shrink-0 font-display text-sm text-accent">{index}</span>
      <div className="min-w-0">
        <h2 className="font-display text-[clamp(1.5rem,4vw,2.1rem)] leading-tight">{title}</h2>
        {sub && <p className="mt-1 text-sm text-muted">{sub}</p>}
      </div>
    </div>
  )
}
