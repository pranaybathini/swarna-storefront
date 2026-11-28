import { chromium } from "playwright";
const BASE = process.env.BASE_URL ?? "http://localhost:3200";
const OUT = new URL("../.smoke-shots/", import.meta.url).pathname;
await import("node:fs").then((fs) => fs.mkdirSync(OUT, { recursive: true }));
const results = [];
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
let errs = [];
page.on(
  "console",
  (m) => m.type() === "error" && !/hydrat/i.test(m.text()) && errs.push(m.text().slice(0, 200)),
);
page.on("pageerror", (e) => errs.push("PAGEERROR " + e.message.slice(0, 200)));
page.on("dialog", (d) => d.accept());
async function step(name, fn) {
  errs = [];
  try {
    await fn();
    await page.waitForTimeout(400);
    results.push({ name, ok: errs.length === 0, errs });
  } catch (e) {
    results.push({ name, ok: false, errs: [String(e.message).split("\n")[0], ...errs] });
  }
  await page
    .screenshot({
      path: `${OUT}${results.length.toString().padStart(2, "0")}-${name.replace(/\W+/g, "-")}.png`,
    })
    .catch(() => {});
}
const persona = async (p) => {
  await page.getByRole("button", { name: "Demo store" }).first().click();
  await page.locator("#demo-panel select").selectOption(p);
  await page.waitForTimeout(1500);
  await page.keyboard.press("Escape");
};

await step("home loads", async () => {
  await page.goto(BASE + "/");
  await page.getByRole("heading", { level: 1 }).waitFor();
  await page.mouse.wheel(0, 3000);
  await page.waitForTimeout(1500);
});
await step("listing + filter", async () => {
  await page.goto(BASE + "/jewellery");
  await page
    .getByText(/designs, from/)
    .first()
    .waitFor();
  await page.waitForTimeout(1500);
  await page
    .getByRole("checkbox", { name: /Platinum/ })
    .first()
    .click();
  await page.waitForURL(/metal=platinum/);
  await page
    .getByText(/designs, from/)
    .first()
    .waitFor();
});
await step("women/men/collections", async () => {
  for (const p of ["/women", "/men", "/collections", "/collections/utsav", "/jewellery/rings"]) {
    await page.goto(BASE + p);
    await page.getByRole("heading", { level: 1 }).waitFor();
  }
});
await step("search → product", async () => {
  await page.goto(BASE + "/jewellery");
  await page.waitForTimeout(2000);
  await page.keyboard.press("/");
  await page.locator("#sheet-search").fill("kada");
  await page.getByRole("option").first().waitFor();
  await page.getByRole("option").first().click();
  await page.waitForURL(/\/p\//);
});
await step("product: price story + inspector", async () => {
  await page.goto(BASE + "/p/kamal-ruby-cocktail-ring");
  await page.getByRole("heading", { level: 1 }).waitFor();
  await page.mouse.wheel(0, 1500);
  await page.waitForTimeout(800);
  await page.locator("#inspect").scrollIntoViewIfNeeded();
  await page.waitForTimeout(2500);
  await page.locator(".hotspot-dot").first().click({ force: true });
  await page.locator(".hotspot-card").waitFor();
  await page.getByRole("button", { name: "Zoom in" }).click();
});
await step("wishlist", async () => {
  await page.goto(BASE + "/jewellery/rings");
  await page
    .getByRole("button", { name: /wishlist/i })
    .first()
    .click();
  await page.goto(BASE + "/wishlist");
  await page.getByRole("heading", { level: 1 }).waitFor();
});
await step("add to bag (guest)", async () => {
  await page.goto(BASE + "/p/rekha-everyday-hoops");
  await page.getByRole("button", { name: "Add to bag" }).first().click();
  await page.getByRole("dialog").getByText(/bag/i).first().waitFor();
});
await step("checkout as shopper", async () => {
  await page.keyboard.press("Escape");
  await page.waitForTimeout(300);
  await persona("shopper");
  await page.goto(BASE + "/checkout");
  await page.getByRole("heading", { level: 1 }).waitFor();
  await page.waitForTimeout(1500);
  const pay = page.getByRole("button", { name: /^Pay|Place order/ }).last();
  await pay.waitFor();
  if (await pay.isDisabled())
    throw new Error(
      "Pay button disabled: " +
        (await page.locator("main").innerText()).slice(0, 300).replace(/\n/g, " | "),
    );
  await pay.click();
  await page.waitForURL(/\/orders\//, { timeout: 15000 });
});
await step("account", async () => {
  await page.goto(BASE + "/account");
  await page.getByRole("heading", { level: 1 }).waitFor();
});
await step("rates page", async () => {
  await page.goto(BASE + "/rates");
  await page.getByRole("heading", { level: 1 }).waitFor();
  await page.waitForTimeout(1000);
});
await step("schemes: join Tola", async () => {
  await persona("member");
  await page.goto(BASE + "/schemes");
  await page.getByRole("heading", { level: 1 }).waitFor();
  await page.goto(BASE + "/schemes/join/swarna-tola");
  await page.waitForTimeout(1500);
  await page.getByRole("checkbox", { name: /I understand/ }).check();
  const join = page.getByRole("button", { name: /^Join|Pay/ }).last();
  if (await join.isDisabled())
    throw new Error(
      "Join disabled: " +
        (await page.locator("main").innerText()).slice(0, 400).replace(/\n/g, " | "),
    );
  await join.click();
  await page.waitForURL(/\/schemes\/my\//, { timeout: 15000 });
});
await step("passbook: Pranay pays Tola instalment", async () => {
  await persona("member");
  await page.goto(BASE + "/schemes/my/en_demo_swarna-tola");
  await page.getByText("Your gold, month by month").waitFor();
  await page.getByRole("button", { name: /^Pay ₹/ }).click();
  await page.getByText(/received/).waitFor();
});
await step("Nidhi value panel", async () => {
  await page.goto(BASE + "/schemes/my/en_demo_swarna-nidhi");
  await page.getByText(/buys/).first().waitFor();
});
await step("admin pages as owner", async () => {
  await persona("owner");
  for (const p of [
    "/admin",
    "/admin/orders",
    "/admin/customers",
    "/admin/rates",
    "/admin/schemes",
    "/admin/schemes/plans",
    "/admin/settings",
    "/admin/audit",
  ]) {
    await page.goto(BASE + p);
    await page.waitForTimeout(1200);
    const t = await page.locator("body").innerText();
    if (/forbidden|not allowed|error/i.test(t.slice(0, 400)))
      throw new Error(p + ": " + t.slice(0, 200));
  }
});
await step("help + 404", async () => {
  await page.goto(BASE + "/help/craftsmanship");
  await page.getByRole("heading", { level: 1 }).waitFor();
});
await step("phone layout", async () => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(BASE + "/p/moti-pearl-studs");
  await page.getByRole("heading", { level: 1 }).waitFor();
  await page.getByRole("button", { name: "Open menu" }).click();
  await page.getByRole("dialog", { name: "Menu" }).waitFor();
  const over = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
  if (over) throw new Error("horizontal overflow on phone");
});
await browser.close();
for (const r of results)
  console.log(
    r.ok ? "PASS" : "FAIL",
    r.name,
    r.errs.length ? JSON.stringify(r.errs.slice(0, 3)) : "",
  );
