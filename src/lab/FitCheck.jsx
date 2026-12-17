import { useMemo, useRef, useState } from 'react'
import { useI18n } from '../i18n.jsx'
import { analyze, buildCorpus, SAMPLE_JD } from '../lab/match.js'

const MAX = 12000

/**
 * Paste a role, get the page's evidence. Everything here is local: the description lives in
 * component state, the corpus is built from the page's own data, and nothing is submitted.
 */
export function FitCheck() {
  const { t, lang } = useI18n()
  const [text, setText] = useState('')
  const [checked, setChecked] = useState(null)
  const input = useRef(null)
  // Rebuild when the language changes, so skill labels and translated bullets keep up.
  const docs = useMemo(() => buildCorpus(t), [t, lang])
  // Derive the result from the current corpus: a language switch re-scores the checked text
  // against the visible page instead of leaving the old language's score and evidence on screen.
  const result = useMemo(() => (checked === null ? null : analyze(checked, docs)), [checked, docs])

  const check = (event) => {
    event.preventDefault()
    setChecked(text.slice(0, MAX))
  }

  const sample = () => {
    setText(SAMPLE_JD)
    setChecked(null)
    input.current?.focus()
  }

  const clear = () => {
    setText('')
    setChecked(null)
    input.current?.focus()
  }

  return (
    <div className="lab-panel lab-tool">
      <h3 className="lab-tool-title">{t('lab.fit.title')}</h3>
      <p className="lab-tool-lede">{t('lab.fit.lede')}</p>

      <form className="lab-form" onSubmit={check}>
        <label className="lab-label" htmlFor="fit-jd">
          {t('lab.jdLabel')}
        </label>
        <textarea
          id="fit-jd"
          ref={input}
          className="lab-input"
          value={text}
          maxLength={MAX}
          rows={6}
          spellCheck="false"
          placeholder={t('lab.placeholder')}
          aria-describedby="fit-private"
          onChange={(event) => {
            setText(event.target.value)
            if (checked !== null) setChecked(null)
          }}
        />
        <div className="lab-actions">
          <button className="btn btn-primary" type="submit" disabled={!text.trim()}>
            {t('lab.check')}
          </button>
          <button className="btn btn-ghost" type="button" onClick={sample}>
            {t('lab.sample')}
          </button>
          <button className="btn btn-ghost" type="button" onClick={clear} disabled={!text && !result}>
            {t('lab.clear')}
          </button>
        </div>
      </form>

      <div className="lab-result" role="status" aria-live="polite">
        {result?.status === 'short' ? <p className="lab-short">{t('lab.short')}</p> : null}
        {result?.status === 'ok' ? (
          <>
            <p className="fit-score">
              <strong>{result.score}%</strong>
              <span>{t('lab.covered')}</span>
            </p>
            <div className="fit-bar" aria-hidden="true">
              <span style={{ inlineSize: `${result.score}%` }} />
            </div>

            <h4 className="lab-subhead">{t('lab.evidence')}</h4>
            {result.matched.length ? (
              <ul className="fit-list">
                {result.matched.map((doc) => (
                  <li key={doc.id}>
                    <a href={doc.href}>{doc.title}</a>
                    <span className="fit-terms">{doc.terms.slice(0, 4).join(' · ')}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="lab-muted">{t('lab.fit.none')}</p>
            )}

            <h4 className="lab-subhead">{t('lab.gaps')}</h4>
            {result.gaps.length ? (
              <ul className="chips fit-gaps">
                {result.gaps.map((gap) => (
                  <li className="chip" key={gap}>
                    {gap}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="lab-muted">{t('lab.noGaps')}</p>
            )}

            <p className="lab-note">{t('lab.note')}</p>
          </>
        ) : null}
      </div>

      <p className="lab-private" id="fit-private">
        {t('lab.private')}
      </p>
    </div>
  )
}
