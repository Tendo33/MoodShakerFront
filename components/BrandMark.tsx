/**
 * Bespoke geometric MoodShaker coupe-and-droplet monogram on a 24×24 grid.
 * Single crisp monochrome vector designed to read cleanly from 16px to 32px.
 */
export function BrandMark({ className = "size-5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      {/* Precision coupe rim & bowl */}
      <path
        d="M4.5 6.75H19.5C19.5 11.1 16.25 14.25 12 14.25C7.75 14.25 4.5 11.1 4.5 6.75Z"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      {/* Liquid meniscus */}
      <path
        d="M6.4 9.5C8.1 10.25 10.1 8.85 12 9.5C13.9 10.15 15.9 8.95 17.6 9.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      {/* Stem & base */}
      <path
        d="M12 14.25V19.75M8.25 19.75H15.75"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      {/* Floating garnish / mood drop */}
      <circle cx="15.5" cy="4.25" r="1.25" fill="currentColor" />
    </svg>
  );
}
