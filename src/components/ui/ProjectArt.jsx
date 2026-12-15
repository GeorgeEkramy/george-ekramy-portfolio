export function ProjectArt({ id }) {
  if (id === 'visualizer') {
    return (
      <div className="art art-audio" aria-hidden="true">
        {Array.from({ length: 28 }, (_, i) => (
          <span key={i} style={{ '--i': i, '--h': 20 + ((i * 37) % 70) }} />
        ))}
      </div>
    )
  }
  return (
    <div className={`art art-${id}`} aria-hidden="true">
      <span className="art-ring r1" />
      <span className="art-ring r2" />
      <span className="art-ring r3" />
    </div>
  )
}
