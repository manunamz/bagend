import { expect, test } from '@playwright/test';

// The main flows, at phone and desktop sizes: the menu opens the hole, the desk opens the papers,
// the pages turn, and the door goes out to the garden and back.

type Hook = {
  room: string;
  seated: string | null;
  enter(room: 'den' | 'garden'): void;
  sit(where: 'desk' | 'bench'): void;
  stand(): void;
  teleport(x: number, z: number, yaw: number, pitch?: number): void;
  frames: number;
  interact: { current: { name: string } | null };
};
declare global { interface Window { bagEnd: Hook } }

test.beforeEach(async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.waitForFunction(() => !!window.bagEnd);
  (page as unknown as { errors: string[] }).errors = errors;
});

test('the title card opens into the study', async ({ page }) => {
  await expect(page.locator('h1')).toHaveText('Bag End');
  await page.click('#go');
  await expect(page.locator('#veil')).toBeHidden();
  await expect(page.locator('#place')).toHaveText('Bag End');
  expect(await page.evaluate(() => window.bagEnd.room)).toBe('den');
  expect((page as unknown as { errors: string[] }).errors).toEqual([]);
});

test('sitting at the desk opens the papers and the pages turn', async ({ page }) => {
  await page.click('#go');
  await page.evaluate(() => window.bagEnd.sit('desk'));
  // software rendering can hold the first frames for seconds, and the seat waits on a timer
  await expect(page.locator('#reader')).toBeVisible({ timeout: 60_000 });
  await expect(page.locator('#page h2')).toContainText('There and Back Again');
  await page.click('#next');
  await expect(page.locator('#page-no')).toContainText('2 of');
  await page.click('#stand');
  await expect(page.locator('#reader')).toBeHidden();
  expect(await page.evaluate(() => window.bagEnd.seated)).toBeNull();
});

test('looking at the chair offers a seat', async ({ page }) => {
  await page.click('#go');
  // software rendering is slow: wait for two frames after the move
  const n = await page.evaluate(() => { window.bagEnd.teleport(-22.5, -2.7, Math.PI, -0.6); return window.bagEnd.frames; });
  await page.waitForFunction((n) => window.bagEnd.frames > n + 1, n, { timeout: 60_000 });
  await expect(page.locator('#look-name')).toHaveText('Bilbo’s chair');
  await expect(page.locator('#look-act')).toContainText('sit down');
});

test('the door leads to the garden, and the bench blows smoke rings', async ({ page }) => {
  await page.click('#go');
  await page.evaluate(() => window.bagEnd.enter('garden'));
  await expect(page.locator('#place')).toHaveText('the garden');
  await page.evaluate(() => window.bagEnd.sit('bench'));
  expect(await page.evaluate(() => window.bagEnd.seated)).toBe('bench');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(100);
  expect(await page.evaluate(() => window.bagEnd.seated)).toBeNull();
});

test('settings are kept between visits', async ({ page }) => {
  // two page loads of the whole hole and garden under software rendering
  test.setTimeout(360_000);
  await page.click('[data-light="night"]');
  await page.click('[data-start="garden"]');
  await page.reload();
  await page.waitForFunction(() => !!window.bagEnd);
  await expect(page.locator('[data-light="night"]')).toHaveClass(/on/);
  await expect(page.locator('#go')).toHaveText('Into the garden');
  await page.click('#reset');
  await page.waitForFunction(() => !!window.bagEnd);
  await expect(page.locator('[data-light="golden"]')).toHaveClass(/on/);
});
