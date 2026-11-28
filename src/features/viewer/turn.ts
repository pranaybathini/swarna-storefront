import { useMemo, useRef, type MutableRefObject, type PointerEvent } from "react";

/** A visitor's hand-turn of a 3D piece, added on top of its automatic spin. Plain data: no three.js here. */
export interface Turn {
  yaw: number;
  pitch: number;
  vel: number;
  velPitch: number;
  down: boolean;
  x: number;
  y: number;
}

/** Drag handlers that turn a piece. Ignores drags that start on a control (button, link, field). */
export function useTurn() {
  const turnRef: MutableRefObject<Turn> = useRef({
    yaw: 0,
    pitch: 0,
    vel: 0,
    velPitch: 0,
    down: false,
    x: 0,
    y: 0,
  });
  const bind = useMemo(() => {
    const turn = turnRef.current;
    const stop = () => void (turn.down = false);
    return {
      onPointerDown: (e: PointerEvent) => {
        if (
          (e.target as HTMLElement).closest(
            "button, a, input, select, textarea, summary, [role=tab], [role=radio]",
          )
        )
          return;
        turn.down = true;
        turn.x = e.clientX;
        turn.y = e.clientY;
        turn.vel = 0;
        turn.velPitch = 0;
      },
      onPointerMove: (e: PointerEvent) => {
        if (!turn.down) return;
        const dx = e.clientX - turn.x;
        const dy = e.clientY - turn.y;
        turn.x = e.clientX;
        turn.y = e.clientY;
        turn.yaw += dx * 0.012;
        turn.vel = dx * 0.012;
        turn.pitch += dy * 0.012; // not clamped: the piece turns a full 360 degrees both ways
        turn.velPitch = dy * 0.012;
      },
      onPointerUp: stop,
      onPointerCancel: stop,
      onPointerLeave: stop,
    };
  }, []);
  return { turnRef, bind };
}

/** Advance the glide after the hand lets go; returns the hand-turn angles [yaw, pitch] to add to the piece. */
export function stepTurn(t: Turn): [number, number] {
  if (!t.down) {
    t.yaw += t.vel;
    t.pitch += t.velPitch;
    t.vel = Math.abs(t.vel) < 0.0002 ? 0 : t.vel * 0.93;
    t.velPitch = Math.abs(t.velPitch) < 0.0002 ? 0 : t.velPitch * 0.93;
  }
  return [t.yaw, t.pitch];
}
