"use client";
/**
 * Rate history chart (lightweight-charts). One metal series at a time — colour names the metal,
 * the heading names the series, so no legend. Movement is shown neutrally (OJS-H2): the series
 * colour never switches to red/green with direction.
 */
import {
  AreaSeries,
  ColorType,
  CrosshairMode,
  createChart,
  type IChartApi,
  type ISeriesApi,
  type Time,
  type UTCTimestamp,
} from "lightweight-charts";
import { useEffect, useRef, useState } from "react";
import type { HistoryPoint } from "@/core/use-cases/rates";
import { formatINR } from "@/core/domain/format";
import type { Paise } from "@/core/domain/units";

const SERIES: Record<"gold" | "silver" | "platinum", { light: string; dark: string }> = {
  gold: { light: "#b08a3e", dark: "#d9bd7e" },
  silver: { light: "#7d848a", dark: "#b3b9be" },
  platinum: { light: "#2b3f73", dark: "#8fa3d6" },
};

const toTime = (t: string, intraday: boolean): Time =>
  intraday ? (Math.floor(Date.parse(t) / 1000) as UTCTimestamp) : (t as Time);
const IST_OFFSET = 5.5 * 3600;

function tokens() {
  const cs = getComputedStyle(document.documentElement);
  const v = (n: string) => cs.getPropertyValue(n).trim();
  const dark = cs.colorScheme.includes("dark") || v("--bg").toLowerCase() === "#12100e";
  return { ink: v("--ink"), muted: v("--muted"), hairline: v("--hairline"), bg: v("--bg"), dark };
}

export function RateChart({
  points,
  metal,
  intraday,
  label,
}: {
  points: HistoryPoint[];
  metal: keyof typeof SERIES;
  intraday: boolean;
  label: string;
}) {
  const host = useRef<HTMLDivElement>(null);
  const chart = useRef<IChartApi | null>(null);
  const series = useRef<ISeriesApi<"Area"> | null>(null);
  const [tip, setTip] = useState<{
    x: number;
    y: number;
    w: number;
    value: number;
    when: string;
  } | null>(null);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const t = tokens();
    const c = createChart(el, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: "transparent" },
        textColor: t.muted,
        fontFamily: "var(--font-instrument), system-ui",
        fontSize: 12,
        attributionLogo: false,
      },
      grid: { vertLines: { visible: false }, horzLines: { color: t.hairline } },
      rightPriceScale: { borderVisible: false, scaleMargins: { top: 0.12, bottom: 0.08 } },
      timeScale: {
        borderVisible: false,
        timeVisible: intraday,
        secondsVisible: false,
        fixLeftEdge: true,
        fixRightEdge: true,
      },
      crosshair: {
        mode: CrosshairMode.Magnet,
        vertLine: { color: t.muted, width: 1, style: 2, labelVisible: false },
        horzLine: { visible: false, labelVisible: false },
      },
      localization: {
        locale: "en-IN",
        priceFormatter: (p: number) => formatINR(Math.round(p * 100) as Paise),
        timeFormatter: (time: Time) => fmtWhen(time, intraday),
      },
      handleScroll: false,
      handleScale: false,
    });
    const colour = SERIES[metal][t.dark ? "dark" : "light"];
    const s = c.addSeries(AreaSeries, {
      lineColor: colour,
      lineWidth: 2,
      topColor: `${colour}33`,
      bottomColor: `${colour}00`,
      priceLineVisible: false,
      lastValueVisible: true,
      crosshairMarkerRadius: 4,
      crosshairMarkerBorderColor: t.bg,
      crosshairMarkerBorderWidth: 2,
      crosshairMarkerBackgroundColor: colour,
    });
    c.subscribeCrosshairMove((param) => {
      const d = param.seriesData.get(s) as { value?: number } | undefined;
      if (!param.point || !param.time || !d?.value) return setTip(null);
      setTip({
        x: param.point.x,
        y: param.point.y,
        w: el.clientWidth,
        value: d.value,
        when: fmtWhen(param.time, intraday),
      });
    });
    chart.current = c;
    series.current = s;
    return () => {
      c.remove();
      chart.current = null;
      series.current = null;
    };
  }, [metal, intraday]);

  useEffect(() => {
    const s = series.current;
    if (!s) return;
    // lightweight-charts plots in UTC; shift intraday points so the axis reads IST.
    s.setData(
      points.map((p) => ({
        time: (intraday ? (toTime(p.t, true) as number) + IST_OFFSET : p.t) as Time,
        value: p.value / 100,
      })),
    );
    chart.current?.timeScale().fitContent();
  }, [points, intraday]);

  return (
    <div className="relative">
      <div
        ref={host}
        className="h-[clamp(260px,42vw,420px)] w-full"
        role="img"
        aria-label={label}
      />
      {tip ? (
        <div
          className="pointer-events-none absolute z-10 -translate-x-1/2 rounded-xs border border-hairline bg-bg px-3 py-2 text-sm shadow-soft"
          style={{ left: Math.min(Math.max(tip.x, 70), tip.w - 70), top: Math.max(tip.y - 64, 0) }}
        >
          <p className="num font-medium">{formatINR(Math.round(tip.value * 100) as Paise)}/g</p>
          <p className="text-muted">{tip.when}</p>
        </div>
      ) : null}
    </div>
  );
}

function fmtWhen(time: Time, intraday: boolean): string {
  if (intraday) {
    const d = new Date(((time as number) - IST_OFFSET) * 1000);
    return `${new Intl.DateTimeFormat("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Kolkata" }).format(d)} IST`;
  }
  const s =
    typeof time === "string" ? time : (time as { year: number; month: number; day: number });
  const d =
    typeof s === "string"
      ? new Date(`${s}T00:00:00Z`)
      : new Date(Date.UTC(s.year, s.month - 1, s.day));
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(d);
}
