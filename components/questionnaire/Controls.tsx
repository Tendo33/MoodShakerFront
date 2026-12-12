"use client";

import { motion } from "motion/react";
import { MotionImage } from "@/components/MotionImage";
import { DUR, EASE_OUT, stepEnter } from "@/lib/motion";
import type { Direction } from "./draft";

export function Question({
  direction,
  progressLabel,
  title,
  hint,
  children,
}: {
  direction: Direction | null;
  progressLabel: string;
  title: string;
  hint: string;
  children: React.ReactNode;
}) {
  return (
    <div id="question-top" className="scroll-mt-24">
      <p className="sr-only">{progressLabel}</p>
      <motion.h1
        {...stepEnter(direction)}
        id="question-title"
        tabIndex={-1}
        className="title text-ink focus:outline-none"
      >
        {title}
      </motion.h1>
      <motion.p {...stepEnter(direction, 1)} className="measure question-hint mt-2 text-small text-note sm:text-body">
        {hint}
      </motion.p>
      <div className="question-options mt-6">{children}</div>
    </div>
  );
}

export function Picked() {
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute top-3 right-3 z-20 grid size-6 place-items-center rounded-full bg-ink text-white opacity-0 shadow-xs transition-opacity duration-[var(--dur-feedback)] ease-out group-has-checked:opacity-100 group-data-pressed:opacity-100"
    >
      <svg viewBox="0 0 10 10" className="size-3">
        <path
          d="M1.8 5.2 L4.1 7.3 L8.2 2.8"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="[stroke-dasharray:10] [stroke-dashoffset:10] transition-[stroke-dashoffset] duration-[var(--dur-feedback)] ease-out group-has-checked:[stroke-dashoffset:0] group-data-pressed:[stroke-dashoffset:0]"
        />
      </svg>
    </span>
  );
}

export function Choice({
  direction,
  name,
  index,
  label,
  note,
  checked,
  onChange,
  onClick,
  image,
  wide,
}: {
  direction: Direction | null;
  name: string;
  index: number;
  label: string;
  note: string;
  checked: boolean;
  onChange: () => void;
  onClick?: (e: React.MouseEvent) => void;
  image: string;
  wide?: "skill" | "style";
}) {
  return (
    <motion.label
      {...stepEnter(direction, index)}
      onClick={onClick}
      className={`group relative flex cursor-pointer flex-col overflow-hidden rounded-[18px] border border-ink/[0.08] bg-white p-3.5 shadow-[0_1px_2px_rgba(18,18,16,0.025)] transition-[border-color,background-color,box-shadow,transform] duration-[var(--dur-feedback)] ease-out hover:-translate-y-0.5 hover:border-ink/20 hover:shadow-[0_12px_28px_-10px_rgba(18,18,16,0.09)] active:scale-[0.985] has-checked:border-ink has-checked:ring-1 has-checked:ring-ink has-checked:shadow-[0_16px_36px_-10px_rgba(18,18,16,0.12)] has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink sm:p-4 ${
        wide === "skill" ? "max-sm:flex-row max-sm:items-center max-sm:gap-4" : ""
      }`}
    >
      <input type="radio" name={name} className="sr-only" checked={checked} onChange={onChange} />
      <span
        aria-hidden
        className="absolute top-3.5 right-3.5 z-10 font-mono text-[10.5px] tracking-[0.08em] text-ink/35 num group-has-checked:hidden"
      >
        0{index + 1}
      </span>
      <span
        className={`relative block overflow-hidden rounded-[12px] bg-canvas ${
          wide === "skill" ? "aspect-[4/3] max-sm:aspect-square max-sm:w-[30%] max-sm:shrink-0" : "aspect-[4/3.1]"
        }`}
      >
        <MotionImage
          src={image}
          alt=""
          fill
          loading="eager"
          quality={90}
          sizes={wide ? "(min-width: 640px) 30vw, 100vw" : "(min-width: 1024px) 22vw, 48vw"}
          className="specimen p-2 transition-[translate,scale] duration-[var(--dur-turn)] ease-out group-hover:-translate-y-1 group-hover:scale-[1.04]"
          data-motion=""
          initial={{ opacity: 0, scale: 1.02 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: DUR.develop, delay: Math.min(index, 3) * 0.04 + 0.08, ease: EASE_OUT }}
        />
      </span>
      <Picked />
      <span className={`block pt-3 ${wide === "skill" ? "max-sm:pt-0" : ""}`}>
        <span className="block font-editorial text-[1.0625rem] font-medium leading-snug text-ink">{label}</span>
        <span className="mt-0.5 block text-xs leading-relaxed text-note">{note}</span>
      </span>
    </motion.label>
  );
}

export function SpiritToggle({
  direction,
  index,
  image,
  label,
  pressed,
  onPressedChange,
}: {
  direction: Direction | null;
  index: number;
  image: string;
  label: string;
  pressed: boolean;
  onPressedChange: (pressed: boolean) => void;
}) {
  return (
    <motion.div {...stepEnter(direction, index)}>
      <button
        type="button"
        aria-pressed={pressed}
        data-pressed={pressed ? "" : undefined}
        onClick={() => onPressedChange(!pressed)}
        className="group relative flex h-auto w-full min-w-0 cursor-pointer flex-col items-center gap-2 rounded-[14px] border border-ink/[0.08] bg-white p-2.5 pb-3 text-[0.8125rem] font-medium text-ink whitespace-normal shadow-[0_1px_2px_rgba(18,18,16,0.025)] transition-[border-color,background-color,box-shadow,scale] duration-[var(--dur-feedback)] ease-out hover:border-ink/20 active:scale-[0.97] data-pressed:border-ink data-pressed:ring-1 data-pressed:ring-ink data-pressed:font-semibold data-pressed:shadow-sm"
      >
        <span className="relative block aspect-[3/4] w-full overflow-hidden rounded-[10px]">
          <MotionImage
            src={image}
            alt=""
            fill
            sizes="(min-width: 640px) 13vw, 30vw"
            className="specimen p-1.5 transition-[scale] duration-[var(--dur-turn)] ease-out group-hover:scale-[1.05]"
            data-motion=""
            initial={{ opacity: 0, scale: 1.02 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: DUR.develop, delay: Math.min(index, 3) * 0.04 + 0.08, ease: EASE_OUT }}
          />
          <Picked />
        </span>
        <span className="leading-tight">{label}</span>
      </button>
    </motion.div>
  );
}
