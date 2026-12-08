/**
 * Bespoke geometric MoodShaker coupe monogram on a 24×24 grid.
 * Fine 1.5px architectural stroke designed for clean optical balance at 16–24px.
 */
export function BrandMark({ className = "size-4.5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M4.5 6.5H19.5C19.5 10.95 16.25 14.2 12 14.2C7.75 14.2 4.5 10.95 4.5 6.5Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="M6.8 9.4C8.4 10 10.2 8.9 12 9.4C13.8 9.9 15.6 8.9 17.2 9.4"
        stroke="currentColor"
        strokeWidth="1.25"
        strokeLinecap="round"
      />
      <path
        d="M12 14.2V19.75M8.25 19.75H15.75"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <circle cx="15.5" cy="4" r="1.15" fill="currentColor" />
    </svg>
  );
}
