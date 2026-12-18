// Miloma logo (kept from the original app): the droplet emblem (public/logo.png) plus the wordmark.
export default function Logo({ size = 34, text = true, light = false, big = false }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <img src="/logo.png" alt="" aria-hidden="true" style={{ height: size, width: 'auto' }} />
      {text && (
        <span className={`font-display font-extrabold tracking-tight ${big ? 'text-4xl' : 'text-xl'} ${light ? 'text-white' : 'text-brand-900'}`}>
          Miloma
        </span>
      )}
    </span>
  )
}
