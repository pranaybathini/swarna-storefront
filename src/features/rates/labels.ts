/** Rate labels shared by server and client components (OJS-P2: time and source on every rate). */
export const timeIST = (iso: string) =>
  new Intl.DateTimeFormat("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Kolkata",
  }).format(new Date(iso));

export const sourceLabel = (s: string) =>
  s === "board" ? "Board rate" : s === "feed" ? "Live market" : "Simulated";
