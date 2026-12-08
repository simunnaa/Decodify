import { expect, test, type Page } from '@playwright/test';

const LEVEL_IDS = ['1-1', '1-2', '1-3', '1-4', '1-5'];

interface Bounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

function overlaps(a: Bounds, b: Bounds): boolean {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

async function waitForSelect(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    return (
      game?.scene.isActive('LevelSelect') && game.scene.getScene('LevelSelect').cards.length === 5
    );
  });
}

async function boot(page: Page): Promise<void> {
  // Keep previous test runs' shared death counts out of guide assertions.
  await page.route('**/api/deaths/**', (route) =>
    route.fulfill({ json: {}, contentType: 'application/json' }),
  );
  await page.goto('/');
  await waitForSelect(page);
}

async function namedBounds(page: Page, sceneName: string, objectName: string): Promise<Bounds> {
  return page.evaluate(
    ({ sceneName, objectName }) => {
      const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
      const object = game.scene.getScene(sceneName).children.getByName(objectName);
      if (!object) throw new Error(`Missing ${sceneName}/${objectName}`);
      const bounds = object.getBounds();
      return { x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height };
    },
    { sceneName, objectName },
  );
}

async function pointerAt(page: Page, x: number, y: number, touch = false): Promise<void> {
  const canvas = await page.locator('canvas').boundingBox();
  if (!canvas) throw new Error('Game canvas has no bounds');
  // Phaser FIT scales the logical 960 × 540 canvas, including portrait phones.
  const screenX = canvas.x + (x / 960) * canvas.width;
  const screenY = canvas.y + (y / 540) * canvas.height;
  if (touch) await page.touchscreen.tap(screenX, screenY);
  else await page.mouse.click(screenX, screenY);
}

async function clickNamed(
  page: Page,
  sceneName: string,
  objectName: string,
  touch = false,
): Promise<void> {
  const bounds = await namedBounds(page, sceneName, objectName);
  await pointerAt(page, bounds.x + bounds.width / 2, bounds.y + bounds.height / 2, touch);
}

async function unlockedLevels(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    return game.scene
      .getScene('LevelSelect')
      .cards.filter((card: any) => !card.locked)
      .map((card: any) => card.level.id);
  });
}

async function startTemple(page: Page, touch = false): Promise<void> {
  await clickNamed(page, 'LevelSelect', 'unlock-all-levels', touch);
  await expect.poll(() => unlockedLevels(page)).toEqual(LEVEL_IDS);
  if (touch) {
    const card = await page.evaluate(() => {
      const scene = (window as { __DECODIFY__?: any }).__DECODIFY__.scene.getScene('LevelSelect');
      return { x: scene.cards[4].container.x, y: scene.cards[4].container.y };
    });
    await pointerAt(page, card.x, card.y, true);
  } else {
    await page.keyboard.press('5');
  }
  await page.waitForFunction(() => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    const hud = game?.scene.getScene('Hud');
    return (
      game?.scene.isActive('Game') &&
      game.scene.getScene('Game').levelDef.id === '1-5' &&
      hud?.children.getByName('guide-suggestion')?.alpha === 1
    );
  });
}

async function suggestion(page: Page): Promise<{ text: string; alpha: number }> {
  return page.evaluate(() => {
    const hud = (window as { __DECODIFY__?: any }).__DECODIFY__.scene.getScene('Hud');
    const text = hud.children.getByName('guide-suggestion');
    return { text: text.text, alpha: text.alpha };
  });
}

async function expectClearHud(page: Page, touch = false): Promise<void> {
  const hint = await namedBounds(page, 'Hud', 'guide-suggestion');
  const ask = await namedBounds(page, 'Hud', 'action-guide');
  const status = await namedBounds(page, 'Hud', 'challenge-status');
  expect(overlaps(hint, ask), 'Suggestion overlaps Ask AI').toBe(false);
  expect(overlaps(hint, status), 'Suggestion overlaps objective status').toBe(false);
  for (const box of [hint, ask, status]) {
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(960);
    expect(box.y + box.height).toBeLessThanOrEqual(540);
  }
  if (touch) {
    const fire = await namedBounds(page, 'Hud', 'action-pulse');
    const controls: Bounds[] = await page.evaluate(() => {
      const hud = (window as { __DECODIFY__?: any }).__DECODIFY__.scene.getScene('Hud');
      return hud.touch.objects
        .filter((object: any) => object.type === 'Arc')
        .map((object: any) => {
          const box = object.getBounds();
          return { x: box.x, y: box.y, width: box.width, height: box.height };
        });
    });
    expect(controls).toHaveLength(3);
    expect(overlaps(fire, ask), 'Fire overlaps Ask AI').toBe(false);
    for (const control of [fire, ...controls]) {
      expect(overlaps(hint, control), 'Suggestion overlaps a touch control').toBe(false);
      expect(overlaps(ask, control), 'Ask AI overlaps a touch control').toBe(false);
    }
  }
}

test('fresh save locks every stage except Level 1, including pointer and keyboard entry', async ({
  page,
}) => {
  await boot(page);
  expect(await unlockedLevels(page)).toEqual(['1-1']);
  const title = await namedBounds(page, 'LevelSelect', 'level-select-title');
  const unlock = await namedBounds(page, 'LevelSelect', 'unlock-all-levels');
  expect(overlaps(title, unlock), 'Unlock button overlaps the title').toBe(false);

  await page.keyboard.press('3');
  await page.waitForFunction(() => {
    const select = (window as { __DECODIFY__?: any }).__DECODIFY__.scene.getScene('LevelSelect');
    return select.children.getByName('level-lock-instructions').text.includes('Level 3 is locked');
  });
  const card = await page.evaluate(() => {
    const scene = (window as { __DECODIFY__?: any }).__DECODIFY__.scene.getScene('LevelSelect');
    return { x: scene.cards[4].container.x, y: scene.cards[4].container.y };
  });
  await pointerAt(page, card.x, card.y);
  await page.waitForFunction(() => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    return (
      game.scene.isActive('LevelSelect') &&
      !game.scene.isActive('Game') &&
      game.scene
        .getScene('LevelSelect')
        .children.getByName('level-lock-instructions')
        .text.includes('Level 5 is locked')
    );
  });
  expect(await unlockedLevels(page)).toEqual(['1-1']);
});

test('clicking Unlock all levels opens all five stages and survives reload', async ({ page }) => {
  await boot(page);
  await clickNamed(page, 'LevelSelect', 'unlock-all-levels');
  await expect.poll(() => unlockedLevels(page)).toEqual(LEVEL_IDS);
  const stored = await page.evaluate(() =>
    JSON.parse(localStorage.getItem('decodify.save.v1') ?? '{}'),
  );
  expect(stored.unlocked).toEqual(LEVEL_IDS);
  await page.reload();
  await waitForSelect(page);
  expect(await unlockedLevels(page)).toEqual(LEVEL_IDS);
  await page.keyboard.press('5');
  await page.waitForFunction(() => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    return game.scene.isActive('Game') && game.scene.getScene('Game').levelDef.id === '1-5';
  });
});

test('the U judging shortcut still unlocks all five levels', async ({ page }) => {
  await boot(page);
  await page.keyboard.press('u');
  await expect.poll(() => unlockedLevels(page)).toEqual(LEVEL_IDS);
});

test('failed AI requests leave an immediate local guide in a separate panel', async ({ page }) => {
  await page.route('**/api/guide', (route) => route.abort('failed'));
  await boot(page);
  await startTemple(page);
  const failed = page.waitForEvent('requestfailed', (request) =>
    request.url().endsWith('/api/guide'),
  );
  await clickNamed(page, 'Hud', 'action-guide');
  await failed;
  await expect.poll(async () => (await suggestion(page)).text).toMatch(/^Field guide · /);
  await expect.poll(async () => (await suggestion(page)).alpha).toBe(1);
  await expectClearHud(page);
});

test('a delayed AI answer remains readable after the earlier local hint would expire', async ({
  page,
}) => {
  await page.route('**/api/guide', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 2600));
    await route.fulfill({
      json: {
        choice: 0,
        reason:
          'The Sun Gate starts the duel; save your shots, then face the glowing weak point to aim.',
      },
    });
  });
  await boot(page);
  await startTemple(page);
  await page.keyboard.press('h');
  await expect.poll(async () => (await suggestion(page)).text).toMatch(/^Field guide · /);
  await expect.poll(async () => (await suggestion(page)).text).toMatch(/^Expedition AI · /);
  await expectClearHud(page);

  // The original local hint's minimum lifetime is 5.2 s. Waiting another
  // 3.5 s after this 2.6 s response crosses that old deadline, while the AI
  // answer's own reading interval must still be running.
  await page.waitForTimeout(3500);
  const current = await suggestion(page);
  expect(current.text).toMatch(/^Expedition AI · /);
  expect(current.alpha).toBe(1);
});

test.describe('portrait touch layout', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('scaled canvas keeps hints, Ask AI, status and touch controls apart', async ({ page }) => {
    await page.route('**/api/guide', (route) => route.abort('failed'));
    await boot(page);
    expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(true);
    const title = await namedBounds(page, 'LevelSelect', 'level-select-title');
    const unlock = await namedBounds(page, 'LevelSelect', 'unlock-all-levels');
    expect(overlaps(title, unlock)).toBe(false);
    await startTemple(page, true);
    await clickNamed(page, 'Hud', 'action-guide', true);
    await expect.poll(async () => (await suggestion(page)).text).toMatch(/^Field guide · /);
    await expect.poll(async () => (await suggestion(page)).alpha).toBe(1);
    await expectClearHud(page, true);
    const canvas = await page.locator('canvas').boundingBox();
    expect(canvas?.width).toBeLessThanOrEqual(390);
    expect(canvas?.height).toBeLessThanOrEqual(844);
  });
});
