export function Section({ id, eyebrow, title, lede, children }: {
  id: string; eyebrow: string; title: string; lede: React.ReactNode; children: React.ReactNode;
}) {
  return (
    <section id={id} className="border-t border-rule pt-10 pb-6">
      <p className="text-[11px] font-semibold tracking-[0.08em] text-accent uppercase">{eyebrow}</p>
      <h2 className="mt-2 max-w-[26ch] font-serif text-3xl leading-tight font-semibold sm:text-4xl">{title}</h2>
      <p className="mt-2 max-w-[62ch] text-muted">{lede}</p>
      <div className="mt-8 space-y-10">{children}</div>
    </section>
  );
}

export function Block({ title, note, children }: { title: string; note?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="min-w-0 border-t border-rule pt-3">
      <h3 className="mb-2 font-serif text-lg font-semibold">{title}</h3>
      {children}
      {note && <p className="mt-2 text-sm text-muted">{note}</p>}
    </div>
  );
}
