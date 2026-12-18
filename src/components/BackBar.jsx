import Icon from './Icon'
import { useLang } from '../lib/i18n'

export default function BackBar({ title, onBack, right }) {
  const { t } = useLang()
  return (
    <div className="backbar">
      <button className="icon-btn" onClick={onBack} aria-label={t.back}><Icon name="left" /></button>
      <h2 className="grow">{title}</h2>
      {right}
    </div>
  )
}
