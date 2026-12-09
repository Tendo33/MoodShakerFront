import { MOOD_DOTS } from "@/lib/moods";

/**
 * COSMOS BAR 6-dot constellation emblem (six moods arranged on a 20×20 orbital ring).
 */
export function BrandMark({ className = "size-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className={className}>
      <circle cx="10" cy="3" r="2" fill="currentColor" />
      <circle cx="16.1" cy="6.5" r="2" fill="currentColor" />
      <circle cx="16.1" cy="13.5" r="2" fill="currentColor" />
      <circle cx="10" cy="17" r="2" fill="currentColor" />
      <circle cx="3.9" cy="13.5" r="2" fill="currentColor" />
      <circle cx="3.9" cy="6.5" r="2" fill="currentColor" />
    </svg>
  );
}

/**
 * Six-dot chromatic Mood Wheel icon for search & blind-pick affordances.
 */
export function MoodWheelIcon({ className = "size-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className={className}>
      <circle cx="10" cy="3.5" r="1.95" fill={MOOD_DOTS.unwind} />
      <circle cx="15.6" cy="6.8" r="1.95" fill={MOOD_DOTS.celebrate} />
      <circle cx="15.6" cy="13.2" r="1.95" fill={MOOD_DOTS.blue} />
      <circle cx="10" cy="16.5" r="1.95" fill={MOOD_DOTS.romantic} />
      <circle cx="4.4" cy="13.2" r="1.95" fill={MOOD_DOTS.spark} />
      <circle cx="4.4" cy="6.8" r="1.95" fill={MOOD_DOTS.reflect} />
    </svg>
  );
}
