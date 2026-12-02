import { expect, test } from "@playwright/test";

const SOUNDCRAFT_URL = process.env.LITEGUI_SOUNDCRAFT_URL ?? "http://127.0.0.1:5186/";

test("soundcraft mounts the edit window", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));

  await page.goto(SOUNDCRAFT_URL);

  await expect(page.locator(".sc-brand-name")).toHaveText("SoundCraft");
  await expect(page.locator(".sc-track")).toHaveCount(9);
  await expect(page.locator(".sc-clip")).toHaveCount(16);
  await expect(page.locator(".sc-clip-row")).toHaveCount(16);
  await expect(page.locator(".sc-dock-tab")).toHaveCount(3);
  await expect(page.locator(".sc-side-name").first()).toHaveText("Kick");
  await expect(page.locator(".sc-midi-note").first()).toBeVisible();
  await expect(page.locator("#sc-session-title")).toContainText("Midnight Groove");
  expect(errors).toEqual([]);
});

test("transport runs and stops with the space bar", async ({ page }) => {
  await page.goto(SOUNDCRAFT_URL);
  const sub = page.locator('[data-transport="sub"]').first();
  const before = await sub.innerText();

  await page.keyboard.press("Space");
  await expect(page.locator("#sc-play-btn")).toHaveClass(/is-playing/, { timeout: 4000 });
  await expect(sub).not.toHaveText(before, { timeout: 4000 });

  await page.keyboard.press("Space");
  await expect(page.locator("#sc-play-btn")).not.toHaveClass(/is-playing/);
  const paused = await sub.innerText();
  await page.waitForTimeout(350);
  await expect(sub).toHaveText(paused);
});

test("clips select, separate at the playhead and undo", async ({ page }) => {
  await page.goto(SOUNDCRAFT_URL);
  const clips = page.locator(".sc-clip");
  const before = await clips.count();

  await page.locator(".sc-clip").filter({ hasText: "Bass" }).first().click();
  await expect(page.locator(".sc-clip.is-selected")).toHaveCount(1);

  const lane = await page.locator("#sc-ruler-lane").boundingBox();
  expect(lane).not.toBeNull();
  if (!lane) return;
  // bar 7 → 24 beats at the default 24 px/beat zoom
  await page.mouse.click(lane.x + 24 * 24, lane.y + 8);
  await page.keyboard.press("Control+e");
  await expect(clips).toHaveCount(before + 5);
  await expect(page.locator(".sc-clip.is-selected")).toHaveCount(0);

  await page.keyboard.press("Control+z");
  await expect(clips).toHaveCount(before);
});

test("mix window exposes channel strips and the EQ plugin", async ({ page }) => {
  await page.goto(SOUNDCRAFT_URL);
  await page.locator('.sc-view-switch button[data-view="mix"]').click();

  await expect(page.locator(".sc-strip")).toHaveCount(9);
  await expect(page.locator(".sc-mix-title")).toHaveText("Mix");
  await expect(page.locator(".sc-dock")).toHaveCount(0);

  const readout = page.locator('[data-strip-track="kick"] .sc-strip-vol');
  await expect(readout).toHaveText("-3.0");
  const fader = await page.locator('[data-fader-track="kick"]').boundingBox();
  expect(fader).not.toBeNull();
  if (!fader) return;
  await page.mouse.move(fader.x + fader.width / 2, fader.y + fader.height * 0.15);
  await page.mouse.down();
  await page.mouse.move(fader.x + fader.width / 2, fader.y + fader.height * 0.5, { steps: 6 });
  await page.mouse.up();
  await expect(readout).not.toHaveText("-3.0");

  await page.locator('.sc-strip[data-strip-track="kick"] .sc-slot').first().click();
  await expect(page.locator(".sc-window--eq")).toBeVisible();
  await expect(page.locator(".sc-window-title").filter({ hasText: "EQ 7-Band" })).toBeVisible();
  await page.locator(".sc-window--eq .sc-window-close").click();
  await expect(page.locator(".sc-window--eq")).toHaveCount(0);
});

test("memory locations and the big counter open as floating windows", async ({ page }) => {
  await page.goto(SOUNDCRAFT_URL);

  await page.locator('.sc-menu-btn[data-menu="Window"]').click();
  await page.locator(".lg-popup-menu__item", { hasText: "Memory Locations" }).first().click();
  await expect(page.locator(".sc-window--memory")).toBeVisible();
  await expect(page.locator(".sc-memory-row")).toHaveCount(5);

  await page.locator('.sc-menu-btn[data-menu="Window"]').click();
  await page.locator(".lg-popup-menu__item", { hasText: "Big Counter" }).first().click();
  await expect(page.locator(".sc-window--counter")).toBeVisible();
  await expect(page.locator('[data-counter="bars"]')).toHaveText("1");
});

test("the MIDI editor adds and removes notes", async ({ page }) => {
  await page.goto(SOUNDCRAFT_URL);
  const notes = page.locator(".sc-midi-note");
  const before = await notes.count();

  const lanes = await page.locator(".sc-midi-lanes").boundingBox();
  expect(lanes).not.toBeNull();
  if (!lanes) return;
  await page.mouse.click(lanes.x + 300, lanes.y + 8);
  await expect(notes).toHaveCount(before + 1);

  await page.keyboard.press("Delete");
  await expect(notes).toHaveCount(before);
});
