export function SectionHead({ id, index, kicker, title, lede }) {
  return (
    <header className="section-head" data-reveal>
      <p className="kicker">
        <span className="kicker-idx">{String(index).padStart(2, '0')}</span>
        {kicker}
      </p>
      <h2 id={`${id}-title`} className="section-title">
        {title}
      </h2>
      {lede ? <p className="section-lede">{lede}</p> : null}
    </header>
  )
}
