import { Download, Mail, MapPin, Phone, UserPlus } from 'lucide-react'
import { GithubIcon, LinkedinIcon } from './ui/BrandIcons.jsx'
import { useI18n } from '../i18n.jsx'
import { PROFILE, SECTIONS } from '../data.js'
import { ContactForm } from './ContactForm.jsx'
import { CopyButton } from './ui/CopyButton.jsx'

export function Contact() {
  const { t } = useI18n()
  return (
    <section id="contact" className="section contact" aria-labelledby="contact-title">
      <div className="container">
        <div className="contact-panel" data-reveal>
          <p className="kicker">
            <span className="kicker-idx">{String(SECTIONS.indexOf('contact') + 1).padStart(2, '0')}</span>
            {t('nav.contact')}
          </p>
          <h2 id="contact-title" className="contact-title">
            {t('contact.title')}
          </h2>
          <p className="section-lede">{t('contact.lede')}</p>
          <div className="contact-actions">
            <a className="btn btn-primary btn-lg" href={PROFILE.cv} download="George_Ekramy_CV.pdf">
              <Download size={20} aria-hidden="true" />
              {t('hero.ctaCv')}
            </a>
            <a className="btn btn-ghost btn-lg" href="/george-ekramy.vcf" download="George_Ekramy.vcf">
              <UserPlus size={20} aria-hidden="true" />
              {t('contact.saveContact')}
            </a>
          </div>
          <div className="contact-cols">
            <ContactForm />
            <ul className="contact-list">
              <li>
                <Mail size={18} aria-hidden="true" />
                <span className="contact-label">{t('contact.email')}</span>
                <a href={`mailto:${PROFILE.email}`} dir="ltr">
                  {PROFILE.email}
                </a>
                <CopyButton value={PROFILE.email} />
              </li>
              <li>
                <Phone size={18} aria-hidden="true" />
                <span className="contact-label">{t('contact.phone')}</span>
                <a href={`tel:${PROFILE.phoneHref}`} dir="ltr">
                  {PROFILE.phone}
                </a>
                <CopyButton value={PROFILE.phone} />
              </li>
              <li>
                <LinkedinIcon size={18} aria-hidden="true" />
                <span className="contact-label">{t('contact.linkedin')}</span>
                <a href={PROFILE.linkedin} target="_blank" rel="me noopener noreferrer" dir="ltr">
                  {PROFILE.linkedinLabel}
                </a>
              </li>
              <li>
                <GithubIcon size={18} aria-hidden="true" />
                <span className="contact-label">{t('contact.github')}</span>
                <a href={PROFILE.github} target="_blank" rel="me noopener noreferrer" dir="ltr">
                  {PROFILE.githubLabel}
                </a>
              </li>
              <li>
                <MapPin size={18} aria-hidden="true" />
                <span className="contact-label">{t('contact.location')}</span>
                <span>{t('place.cairo')}</span>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </section>
  )
}
