// Screenshots pages as a persona: node .tour.mjs base dir persona path:name ...
import { chromium } from "@playwright/test";
const [base, dir, persona, ...pages] = process.argv.slice(2);
const w = +(process.env.W ?? 1440);
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: w, height: 844 } });
const errs = [];
p.on("console", (m) => m.type() === "error" && errs.push(m.text().slice(0, 2500)));
p.on("pageerror", (e) => errs.push(String(e).slice(0, 2500)));
await p.goto(`${base}/rates`, { waitUntil: "load" });
await p.waitForTimeout(1500);
if (persona !== "guest") {
  await p.getByLabel("View as").selectOption(persona);
  await p.waitForTimeout(2000);
}
for (const spec of pages) {
  const [path, name] = spec.split(":");
  await p.goto(`${base}${path}`, { waitUntil: "load" });
  await p.waitForTimeout(2500);
  await p.screenshot({ path: `${dir}/${name}.png`, fullPage: true });
}
console.log(errs.length ? [...new Set(errs)].join("\n") : "no console errors");
await b.close();
