import Icon from './Icon'

export default function PeriodBar({ label, onPrev, onNext, nextDisabled }) {
  return (
    <div className="periodbar">
      <button className="icon-btn" onClick={onPrev} aria-label="Previous"><Icon name="left" /></button>
      <div className="periodbar-label">{label}</div>
      <button className="icon-btn" onClick={onNext} disabled={nextDisabled} aria-label="Next"><Icon name="right" /></button>
    </div>
  )
}
