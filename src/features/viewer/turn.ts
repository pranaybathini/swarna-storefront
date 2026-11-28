import { useMemo, useRef, type MutableRefObject, type PointerEvent } from "react";

/** A visitor's hand-turn of a 3D piece, added on top of its automatic spin. Plain data: no three.js here. */
export interface Turn {
  yaw: number;
  vel: number;
  down: boolean;
  x: number;
}

/** Drag handlers that turn a piece. Ignores drags that start on a control (button, link, field). */
export function useTurn() {
  const turnRef: MutableRefObject<Turn> = useRef({ yaw: 0, vel: 0, down: false, x: 0 });
  const bind = useMemo(() => {
    const turn = turnRef.current;
    const stop = () => void (turn.down = false);
    return {
      onPointerDown: (e: PointerEvent) => {
        if ((e.target as HTMLElement).closest("button, a, input, select, textarea, summary, [role=tab], [role=radio]")) return;
        turn.down = true;
        turn.x = e.clientX;
        turn.vel = 0;
      },
      onPointerMove: (e: PointerEvent) => {
        if (!turn.down) return;
        const dx = e.clientX - turn.x;
        turn.x = e.clientX;
        turn.yaw += dx * 0.012;
        turn.vel = dx * 0.012;
      },
      onPointerUp: stop,
      onPointerCancel: stop,
      onPointerLeave: stop,
    };
  }, []);
  return { turnRef, bind };
}

/** Advance the glide after the hand lets go; returns the hand-turn angle to add to the piece. */
export function stepTurn(t: Turn): number {
  if (!t.down) {
    t.yaw += t.vel;
    t.vel = Math.abs(t.vel) < 0.0002 ? 0 : t.vel * 0.93;
  }
  return t.yaw;
}
