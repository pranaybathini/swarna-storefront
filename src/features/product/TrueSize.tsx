"use client";
/**
 * True size: draws ring and bangle sizes at their real millimetre size on this screen.
 * Screens differ in pixels per millimetre, so the visitor calibrates once by matching a bank
 * card (every one is 85.6 mm wide). The calibration is kept in this browser only.
 */
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Ruler, X } from "lucide-react";
import { CARD_MM, innerDiameterMm, type SizedKind } from "@/core/domain/sizing";
import { cn } from "@/lib/cn";

const KEY = "swarna.pxPerMm.v1";
const NOMINAL = 96 / 25.4; // CSS reference pixel; real screens differ, hence calibration

function readCal(): number | null {
  try {
    const v = Number(localStorage.getItem(KEY));
    return v > 1 && v < 20 ? v : null;
  } catch {
    return null;
  }
}
const listeners = new Set<() => void>();
const subscribe = (cb: () => void) => (listeners.add(cb), () => listeners.delete(cb));
function saveCal(v: number) {
  try {
    localStorage.setItem(KEY, String(v));
  } catch {
    /* private mode: the calibration lasts for this visit only */
  }
  listeners.forEach((l) => l());
}

export function TrueSize({
  kind,
  sizes,
  value,
  onPick,
}: {
  kind: SizedKind;
  sizes: string[];
  value: string | undefined;
  onPick: (s: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const saved = useSyncExternalStore(subscribe, readCal, () => null);
  const [draft, setDraft] = useState<number | null>(null);
  const calibrating = draft !== null;
  const pxPerMm = draft ?? saved ?? NOMINAL;

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  const sized = sizes.filter((s) => innerDiameterMm(kind, s) !== null);
  if (!sized.length) return null;
  const current = value && sized.includes(value) ? value : sized[0]!;
  const dia = innerDiameterMm(kind, current)!;
  const band = kind === "ring" ? 2.2 : 5; // drawn band width, mm
  const box = (dia + band * 2 + 4) * pxPerMm;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-3 inline-flex items-center gap-2 text-sm underline decoration-hairline-strong underline-offset-4 hover:decoration-current"
      >
        <Ruler className="size-4" strokeWidth={1.5} /> Find your size at true size
      </button>
      <dialog
        ref={dialog}
        onClose={() => {
          setOpen(false);
          setDraft(null);
        }}
        aria-labelledby="ts-title"
        className="m-auto max-h-[92dvh] w-[min(40rem,calc(100vw-2rem))] overflow-y-auto rounded-xs bg-bg p-6 text-ink shadow-soft backdrop:bg-[rgb(26_22_18/0.45)]"
      >
        <div className="flex items-start justify-between gap-4">
          <h2 id="ts-title" className="font-display text-h3">
            {calibrating ? "Match a bank card" : "Your size, at true size"}
          </h2>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="grid size-10 shrink-0 place-items-center"
            aria-label="Close"
          >
            <X className="size-5" />
          </button>
        </div>

        {calibrating ? (
          <>
            <p className="mt-2 text-muted">
              Hold any bank or ID card flat against the screen, then slide until the outline matches
              its width exactly.
            </p>
            <div className="mt-6 grid place-items-center overflow-hidden">
              <div
                className="rounded-[3mm] border-2 border-ink"
                style={{
                  width: CARD_MM.w * pxPerMm,
                  height: CARD_MM.h * pxPerMm,
                  borderRadius: 3.2 * pxPerMm,
                }}
              />
            </div>
            <label className="mt-6 block text-sm">
              <span className="text-muted">Outline width</span>
              <input
                type="range"
                min={2}
                max={9}
                step={0.01}
                value={pxPerMm}
                onChange={(e) => setDraft(Number(e.target.value))}
                className="mt-2 w-full"
              />
            </label>
            <div className="mt-6 flex gap-3">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => (saveCal(pxPerMm), setDraft(null))}
              >
                It matches
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => setDraft(null)}>
                Cancel
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="mt-2 text-muted">
              Lay a {kind === "ring" ? "ring" : "bangle"} you already wear on the screen. The size
              whose inside edge lines up with yours is your size.
            </p>
            <div className="mt-6 grid place-items-center" style={{ minHeight: Math.min(box, 420) }}>
              <svg
                width={box}
                height={box}
                viewBox={`0 0 ${box} ${box}`}
                role="img"
                aria-label={`Size ${current}: ${dia} mm across the inside`}
                className="max-w-full"
              >
                <circle
                  cx={box / 2}
                  cy={box / 2}
                  r={((dia + band) / 2) * pxPerMm}
                  fill="none"
                  stroke="var(--accent)"
                  strokeOpacity={0.35}
                  strokeWidth={band * pxPerMm}
                />
                <circle
                  cx={box / 2}
                  cy={box / 2}
                  r={(dia / 2) * pxPerMm}
                  fill="none"
                  stroke="var(--ink)"
                  strokeWidth={1}
                />
                <line
                  x1={box / 2 - (dia / 2) * pxPerMm}
                  x2={box / 2 + (dia / 2) * pxPerMm}
                  y1={box / 2}
                  y2={box / 2}
                  stroke="var(--muted)"
                  strokeDasharray="3 3"
                />
              </svg>
            </div>
            <p className="num mt-2 text-center">
              Size {current} · <span className="text-muted">{dia} mm across the inside</span>
            </p>
            <div
              role="radiogroup"
              aria-label="Sizes"
              className="mt-4 flex flex-wrap justify-center gap-2"
            >
              {sized.map((s) => (
                <button
                  key={s}
                  type="button"
                  role="radio"
                  aria-checked={s === current}
                  onClick={() => onPick(s)}
                  className={cn(
                    "num min-h-11 min-w-11 rounded-xs border px-3 text-sm",
                    s === current
                      ? "border-ink bg-ink text-bg"
                      : "border-hairline-strong hover:border-ink",
                  )}
                >
                  {s}
                </button>
              ))}
            </div>
            <p className="mt-6 text-sm text-muted">
              {saved
                ? "Calibrated for this screen. "
                : "Not calibrated yet, so sizes may be off by a few percent. "}
              <button
                type="button"
                className="underline underline-offset-4"
                onClick={() => setDraft(pxPerMm)}
              >
                {saved ? "Recalibrate" : "Calibrate with a card"}
              </button>
            </p>
          </>
        )}
      </dialog>
    </>
  );
}
