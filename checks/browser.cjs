"use strict";

const assert = require("node:assert/strict");
const { resolve } = require("node:path");
const { pathToFileURL } = require("node:url");
const { chromium } = require("playwright-core");

async function check(browser) {
  const page = await browser.newPage({ offline: true, viewport: { width: 1366, height: 768 } });
  page.setDefaultTimeout(4000);
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("requestfailed", request => errors.push(request.url()));
  page.on("request", request => {
    if (request.url().startsWith("http")) errors.push(request.url());
  });
  await page.goto(pathToFileURL(resolve(__dirname, "../index.html")).href);
  await page.evaluate(() => document.fonts.ready);
  const repository = page.getByRole("link", { name: /GitHub/ });
  assert.equal(await repository.getAttribute("href"), "https://github.com/IsWaFF/Binary-Relations-Studio");
  assert.equal(await repository.getAttribute("target"), "_blank");
  assert.ok(await repository.isVisible());

  const count = selector => page.locator(selector).count();
  const content = selector => page.locator(selector).textContent();
  const added = () => page.locator("#steps .pairs button").allTextContents();
  async function load(name) {
    await page.selectOption("#example", name);
    await page.click("#load");
  }

  assert.equal(await count("#source .one"), 3);
  assert.equal(await count("#result .one"), 6);
  assert.equal(await count("#result .added"), 3);
  assert.deepEqual(await added(), ["(A, C)", "(B, D)", "(A, D)"]);
  assert.match(await content("#transitive"), /Есть \(A, B\) и \(B, C\), нет \(A, C\)/);
  assert.equal(await content("#formula"), "R⁺ = R ∪ R² ∪ R³ ∪ R⁴");
  assert.deepEqual(await page.locator("#steps details p").allTextContents(),
    ["R² = {(A, C), (B, D)}", "R³ = {(A, D)}", "R⁴ = ∅"]);
  await page.getByTitle("Почему добавлена пара (A, D)?").click();
  assert.match(await content("#proof-detail"), /\(A, B\) ∈ R, \(B, C\) ∈ R, \(C, D\) ∈ R\s+⇒\s+\(A, D\) ∈ R³/);
  await page.keyboard.press("Escape");

  await page.focus("#cell-0-1");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Space");
  assert.equal(await page.evaluate(() => document.activeElement.id), "cell-0-2");
  assert.deepEqual(await added(), ["(A, D)", "(B, D)"]);
  await page.click("#apply");
  assert.equal(await count("#source .one"), 6);
  assert.equal(await content("#transitive .pass"), "Да");
  assert.ok(await page.isDisabled("#apply"));
  await page.keyboard.press("Control+z");
  assert.equal(await count("#source .one"), 4);
  await page.click("#redo");
  assert.equal(await count("#source .one"), 6);

  await load("chain");
  await page.click('[data-kind="reflexive"]');
  assert.equal(await count("#result .added"), 4);
  await page.click("#result .added >> nth=0");
  assert.match(await content("#proof-detail"), /\(A, A\) ∈ Δ/);
  await page.keyboard.press("Escape");
  await page.click('[data-kind="symmetric"]');
  assert.deepEqual(await added(), ["(B, A)", "(C, B)", "(D, C)"]);
  await page.click("#steps .pairs button >> nth=0");
  assert.equal(await content("#proof-detail"), "(A, B) ∈ R  ⇒  (B, A) ∈ R⁻¹");
  await page.keyboard.press("Escape");
  assert.equal(await count("#source .one"), 3);

  await load("equivalence");
  assert.equal(await content("#classes"), "{{A, B}, {C, D}}");
  assert.equal(await count("#types span"), 2);
  await load("order");
  assert.equal(await content("#types"), "Частичный порядок");
  assert.ok(await page.isHidden("#classes-block"));
  await load("tolerance");
  assert.equal(await content("#types"), "Толерантность");
  await load("identity");
  assert.equal(await count("#types span"), 3);
  await load("random");
  await page.click("#clear");
  assert.equal(await content("#relation"), "R = ∅");
  await page.selectOption("#size", "3");
  await page.click("#rename");
  for (const invalid of ["x, x, y", "x,,z", "x, y", "123456789, y, z"]) {
    await page.fill("#labels", invalid);
    await page.press("#labels", "Enter");
    assert.ok(await page.isVisible("#label-error"));
    assert.equal(await content("#set"), "X = {A, B, C}");
  }
  await page.fill("#labels", "1, 2, 3");
  await page.press("#labels", "Enter");
  await page.press("#cell-0-1", "1");
  await page.press("#cell-1-0", "1");
  await page.click('[data-kind="transitive"]');
  assert.deepEqual(await added(), ["(1, 1)", "(2, 2)"]);
  await page.selectOption("#size", "8");
  assert.equal(await count("#source .bit"), 64);
  assert.equal(await count("#source .one"), 2);
  await load("chain");
  assert.equal(await count("#result .added"), 21);

  for (const width of [1440, 1024, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 800 });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    await repository.click({ trial: true });
  }
  await page.selectOption("#mobile-kind", "reflexive");
  assert.equal(await count("#result .added"), 8);
  await page.selectOption("#size", "3");
  assert.equal(await count("#source .one"), 2);
  await page.click("#undo");
  assert.equal(await page.inputValue("#size"), "8");
  await page.click("#rename");
  await page.fill("#labels", Array.from("12345678", i => "Элемент" + i).join(", "));
  await page.press("#labels", "Enter");
  for (const id of ["source", "result"]) {
    assert.ok(await page.locator("#" + id).evaluate(box => {
      box.scrollLeft = box.scrollWidth;
      const bounds = box.getBoundingClientRect();
      const label = box.querySelector("tbody th").getBoundingClientRect();
      const last = box.querySelector("tbody td:last-child .bit").getBoundingClientRect();
      return box.scrollLeft > 0 && bounds.left <= label.left && label.right <= last.left && last.right <= bounds.right;
    }), id);
  }
  await page.click("#cell-7-7");
  for (let j = 6; j >= 0; j--) {
    await page.keyboard.press("ArrowLeft");
    assert.ok(await page.locator(`#cell-7-${j}`).evaluate(cell => {
      const label = cell.closest("tr").querySelector("th").getBoundingClientRect();
      return cell === document.activeElement && cell.getBoundingClientRect().left >= label.right;
    }));
  }
  assert.deepEqual(errors, []);
  console.log("Проверены офлайн-запуск, замыкания и их обоснования, типы, клавиатура и узкий экран.");
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || "/usr/bin/chromium" });
  try {
    await check(browser);
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
