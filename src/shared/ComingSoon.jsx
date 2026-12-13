import { Construction } from 'lucide-react'
import '../features/social/SocialPage.css'

export default function ComingSoon({ eyebrow, title, description }) {
  return (
    <section className="social-page">
      <p className="social-eyebrow">{eyebrow}</p>
      <div className="social-mark" aria-hidden="true"><Construction size={27} strokeWidth={1.7} /></div>
      <h1>Próximamente</h1>
      <p>{title}</p>
      {description && <p className="coming-soon-note">{description}</p>}
    </section>
  )
}
