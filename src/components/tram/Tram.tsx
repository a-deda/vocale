/** De tram van voren, zoals hij je tegemoet komt. Markeert waar je bent. */
export default function Tram({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 28 38" className={className} aria-hidden>
      <path d="M9 3.2 14 .8l5 2.4" fill="none" className="stroke-ink" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="1.5" y="4" width="25" height="30" rx="6" className="fill-arancio stroke-ink" strokeWidth="2" />
      <rect x="7" y="6.8" width="14" height="4.4" rx="1.2" className="fill-ink" />
      <path d="M5 14.2h18v8.2a1.6 1.6 0 0 1-1.6 1.6H6.6A1.6 1.6 0 0 1 5 22.4z" className="fill-sheet stroke-ink" strokeWidth="1.8" />
      <path d="M14 14.2V24" className="stroke-ink" strokeWidth="1.6" />
      <circle cx="14" cy="28.8" r="2.3" className="fill-sheet stroke-ink" strokeWidth="1.6" />
      <path d="M6 36.6h4M18 36.6h4" className="stroke-ink" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}
