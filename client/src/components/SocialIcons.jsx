export function InstagramIcon({ className = 'h-7 w-7' }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <defs>
        <radialGradient id="igGrad" cx="19.38" cy="42.035" r="44.899" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#ffdd55" />
          <stop offset="0.1" stopColor="#ffdd55" />
          <stop offset="0.5" stopColor="#ff543e" />
          <stop offset="1" stopColor="#c837ab" />
        </radialGradient>
        <radialGradient id="igGrad2" cx="11.786" cy="5.54" r="29.813" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#3771c8" />
          <stop offset="0.128" stopColor="#3771c8" />
          <stop offset="1" stopColor="#6600ff" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect x="4" y="4" width="40" height="40" rx="11" fill="url(#igGrad)" />
      <rect x="4" y="4" width="40" height="40" rx="11" fill="url(#igGrad2)" />
      <rect x="11" y="11" width="26" height="26" rx="7" fill="none" stroke="#fff" strokeWidth="3" />
      <circle cx="24" cy="24" r="6.5" fill="none" stroke="#fff" strokeWidth="3" />
      <circle cx="32" cy="16" r="2" fill="#fff" />
    </svg>
  );
}

export function FacebookIcon({ className = 'h-7 w-7' }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <circle cx="24" cy="24" r="20" fill="#1877F2" />
      <path
        fill="#FFFFFF"
        d="M26.6 38V25.6h4.2l.6-4.9h-4.8v-3.1c0-1.4.4-2.4 2.4-2.4h2.6v-4.4c-.4-.1-2-.2-3.8-.2-3.8 0-6.3 2.3-6.3 6.5v3.6h-4.2v4.9h4.2V38h5.1z"
      />
    </svg>
  );
}

export function WhatsAppIcon({ className = 'h-5 w-5' }) {
  return (
    <svg viewBox="0 0 32 32" className={className} fill="currentColor" aria-hidden="true">
      <path d="M16 3C8.82 3 3 8.82 3 16c0 2.42.67 4.78 1.94 6.84L3 29l6.36-1.88A12.93 12.93 0 0 0 16 29c7.18 0 13-5.82 13-13S23.18 3 16 3zm0 23.6c-2.1 0-4.14-.59-5.9-1.71l-.42-.26-3.77 1.11 1.13-3.66-.27-.44A10.56 10.56 0 0 1 5.4 16C5.4 10.15 10.15 5.4 16 5.4S26.6 10.15 26.6 16 21.85 26.6 16 26.6zm5.82-7.92c-.32-.16-1.89-.93-2.18-1.04-.29-.11-.5-.16-.72.16-.21.32-.82 1.04-1.01 1.25-.18.21-.37.24-.69.08-.32-.16-1.35-.5-2.57-1.59-.95-.85-1.59-1.9-1.78-2.22-.19-.32-.02-.49.14-.65.14-.14.32-.37.48-.56.16-.19.21-.32.32-.53.11-.21.05-.4-.03-.56-.08-.16-.72-1.73-.98-2.37-.26-.62-.52-.54-.72-.55h-.61c-.21 0-.56.08-.85.4-.29.32-1.12 1.09-1.12 2.66s1.15 3.09 1.31 3.3c.16.21 2.26 3.45 5.47 4.84.76.33 1.36.53 1.82.67.77.24 1.46.21 2.01.13.61-.09 1.89-.77 2.15-1.52.27-.75.27-1.39.19-1.52-.08-.13-.29-.21-.61-.37z" />
    </svg>
  );
}
