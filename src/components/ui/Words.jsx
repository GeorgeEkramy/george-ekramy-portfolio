export function Words({ text, base = 0 }) {
  const words = text.split(' ')
  return words.map((w, i) => (
    <span className="word" key={`${w}-${i}`}>
      <span className="word-in" style={{ '--i': base + i }}>
        {w}
        {i < words.length - 1 ? '\u00A0' : ''}
      </span>
    </span>
  ))
}
