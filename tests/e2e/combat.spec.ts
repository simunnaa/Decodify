import { expect, test, type Page } from '@playwright/test';

// Teleport only to set up isolated encounters. Shots, fireballs, damage,
// gravity changes and completion still run through the live game systems.
async function startLevel(page: Page, digit: string): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await page.waitForFunction(() => (window as any).__DECODIFY__?.scene.isActive('LevelSelect'));
  await page.keyboard.press('u');
  await page.waitForFunction(() => {
    const scene = (window as any).__DECODIFY__.scene.getScene('LevelSelect');
    return scene.cards.every((card: any) => !card.locked);
  });
  await page.keyboard.press(digit);
  await page.waitForFunction((id) => {
    const game = (window as any).__DECODIFY__;
    return game.scene.isActive('Game') && game.scene.getScene('Game').levelDef.id === id;
  }, `1-${digit}`);
  return errors;
}

async function enterArena(page: Page, waitForArrival = true): Promise<void> {
  await page.evaluate(() => {
    const scene = (window as any).__DECODIFY__.scene.getScene('Game');
    scene.player.body.reset(76 * 32, 467);
  });
  await page.waitForFunction(() =>
    Boolean((window as any).__DECODIFY__.scene.getScene('Game').challenge.dragon),
  );
  await page.keyboard.press('ArrowRight', { delay: 80 });
  if (waitForArrival) {
    await page.waitForFunction(
      () => (window as any).__DECODIFY__.scene.getScene('Game').challenge.dragon.arrived,
    );
  }
}

async function bossState(page: Page) {
  return page.evaluate(() => {
    const game = (window as any).__DECODIFY__;
    const scene = game.scene.getScene('Game');
    const challenge = scene.challenge;
    const boss = challenge.dragon;
    return {
      health: boss.health,
      alive: boss.alive,
      arrived: boss.arrived,
      heightRatio: boss.displayHeight / scene.player.displayHeight,
      animationRate: boss.anims.timeScale,
      walls: challenge.arenaWalls.length,
      flames: challenge.flames.length,
      spirit: challenge.spirit,
      hearts:
        game.scene.getScene('Hud').children.getByName('player-hearts')?.text ??
        game.scene.getScene('Hud').livesText.text,
    };
  });
}

async function jumpAndShoot(page: Page, remainingHealth: number): Promise<void> {
  await page.waitForFunction(() => {
    const scene = (window as any).__DECODIFY__.scene.getScene('Game');
    return scene.player.body.blocked.down && scene.challenge.elapsed >= scene.challenge.pulseReady;
  });
  await page.keyboard.down('ArrowUp');
  try {
    await page.waitForFunction(() => {
      const scene = (window as any).__DECODIFY__.scene.getScene('Game');
      const deltaY = scene.player.y - scene.challenge.dragon.weakPoint.y;
      return deltaY >= -2 && deltaY <= 18 && scene.player.body.velocity.y < 0;
    });
    await page.keyboard.press('Space');
    await expect.poll(async () => (await bossState(page)).health).toBe(remainingHealth);
  } finally {
    await page.keyboard.up('ArrowUp');
  }
}

test('the smaller dragon flies in at the Sun Gate and its entrance pauses and restarts cleanly', async ({
  page,
}) => {
  const errors = await startLevel(page, '5');
  await enterArena(page, false);
  expect(await bossState(page)).toMatchObject({
    health: 3,
    arrived: false,
    heightRatio: 4,
    walls: 2,
  });
  await page.keyboard.press('Space');
  await page.waitForTimeout(150);
  expect(await bossState(page)).toMatchObject({ health: 3, spirit: 6, flames: 0 });
  await page.keyboard.press('p');
  await page.waitForFunction(() => (window as any).__DECODIFY__.scene.isPaused('Game'));
  const paused = await page.evaluate(() => {
    const boss = (window as any).__DECODIFY__.scene.getScene('Game').challenge.dragon;
    return { x: boss.x, y: boss.y, arrived: boss.arrived };
  });
  await page.waitForTimeout(650);
  expect(
    await page.evaluate(() => {
      const boss = (window as any).__DECODIFY__.scene.getScene('Game').challenge.dragon;
      return { x: boss.x, y: boss.y, arrived: boss.arrived };
    }),
  ).toEqual(paused);
  await page.keyboard.press('p');
  await page.waitForTimeout(100);
  expect((await bossState(page)).arrived).toBe(false);

  // Restart mid-flight: the old arrival and attack schedule must not leak.
  await page.keyboard.press('r');
  await page.waitForFunction(() => {
    const scene = (window as any).__DECODIFY__.scene.getScene('Game');
    return scene.player.x < 100 && !scene.challenge.dragon;
  });
  await page.waitForTimeout(2000);
  expect(
    await page.evaluate(() => {
      const challenge = (window as any).__DECODIFY__.scene.getScene('Game').challenge;
      return { boss: Boolean(challenge.dragon), flames: challenge.flames.length };
    }),
  ).toEqual({ boss: false, flames: 0 });
  await enterArena(page);
  expect(await bossState(page)).toMatchObject({ arrived: true, health: 3, heightRatio: 4 });
  expect(errors).toEqual([]);
});

test('three accurate jump shots weaken and defeat the smaller airborne dragon, then reopen the exit', async ({
  page,
}) => {
  const errors = await startLevel(page, '5');
  await enterArena(page);
  expect(await bossState(page)).toMatchObject({
    health: 3,
    alive: true,
    heightRatio: 4,
    walls: 2,
  });

  // A shot in the wrong direction must not reduce dragon health.
  await page.keyboard.press('ArrowLeft', { delay: 80 });
  await page.keyboard.press('Space');
  await page.waitForTimeout(150);
  expect((await bossState(page)).health).toBe(3);
  await page.keyboard.press('ArrowRight', { delay: 80 });
  await page.waitForTimeout(650);

  for (const health of [2, 1, 0]) {
    await jumpAndShoot(page, health);
    if (health > 0) {
      expect((await bossState(page)).alive).toBe(true);
      expect((await bossState(page)).animationRate).toBeLessThan(health === 2 ? 1 : 0.72);
      await page.waitForTimeout(680);
    }
  }
  await expect.poll(async () => (await bossState(page)).walls).toBe(0);
  expect(await bossState(page)).toMatchObject({ alive: false, flames: 0 });

  // Defeating the boss alone cannot skip the mandatory coin objective.
  await page.evaluate(() => {
    const scene = (window as any).__DECODIFY__.scene.getScene('Game');
    scene.player.body.reset(scene.level.goal.x, scene.level.goal.y - 10);
  });
  await page.waitForTimeout(400);
  expect(await page.evaluate(() => (window as any).__DECODIFY__.scene.isActive('Game'))).toBe(true);
  await page.evaluate(() => {
    const scene = (window as any).__DECODIFY__.scene.getScene('Game');
    for (const coin of [...scene.groups.coins.getChildren()]) scene.handleCoin(coin);
    scene.player.body.reset(scene.level.goal.x, scene.level.goal.y - 10);
  });
  await page.waitForFunction(() => (window as any).__DECODIFY__.scene.isActive('Result'));
  expect(
    await page.evaluate(() => (window as any).__DECODIFY__.scene.getScene('Result').result.outcome),
  ).toBe('complete');
  expect(errors).toEqual([]);
});

test('dragon contact is safe and exactly three separate fireball hits end the duel', async ({
  page,
}) => {
  const errors = await startLevel(page, '5');
  await enterArena(page);

  // Touching the dragon remains safe even though its attacks are harder.
  await page.evaluate(() => {
    const scene = (window as any).__DECODIFY__.scene.getScene('Game');
    scene.player.body.reset(scene.challenge.dragon.x, 467);
    scene.handleEnemy(scene.challenge.dragon);
  });
  await page.waitForTimeout(120);
  expect((await bossState(page)).hearts).toBe('♥♥♥');
  await page.evaluate(() => {
    const scene = (window as any).__DECODIFY__.scene.getScene('Game');
    scene.player.body.reset(76 * 32, 467);
  });

  // Let the real warning/projectile schedule fire at the stationary player.
  for (const hearts of ['♥♥♡', '♥♡♡']) {
    await expect.poll(async () => (await bossState(page)).hearts, { timeout: 14_000 }).toBe(hearts);
    expect(
      await page.evaluate(() => (window as any).__DECODIFY__.scene.getScene('Game').player.dead),
    ).toBe(false);
  }
  await page.waitForFunction(() => (window as any).__DECODIFY__.scene.isActive('Result'), null, {
    timeout: 14_000,
  });
  const result = await page.evaluate(
    () => (window as any).__DECODIFY__.scene.getScene('Result').result,
  );
  expect(result).toMatchObject({ outcome: 'gameover', lives: 0 });
  expect(errors).toEqual([]);
});

test('an empty weapon recharges and a faster multi-fireball warning can be dodged', async ({
  page,
}) => {
  const errors = await startLevel(page, '5');
  await enterArena(page);
  await page.evaluate(() => {
    const challenge = (window as any).__DECODIFY__.scene.getScene('Game').challenge;
    challenge.spirit = 0;
  });
  await page.waitForFunction(() => {
    const challenge = (window as any).__DECODIFY__.scene.getScene('Game').challenge;
    return Boolean(challenge.breathWarning);
  });
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(700);
  await page.keyboard.up('ArrowRight');
  await page.waitForFunction(() => {
    const challenge = (window as any).__DECODIFY__.scene.getScene('Game').challenge;
    return challenge.flames.length > 1;
  });
  const speeds = await page.evaluate(() => {
    const challenge = (window as any).__DECODIFY__.scene.getScene('Game').challenge;
    return challenge.flames.map((flame: any) => Math.hypot(flame.vx, flame.vy));
  });
  expect(speeds.length).toBeGreaterThanOrEqual(2);
  expect(Math.min(...speeds)).toBeGreaterThanOrEqual(400);
  await expect
    .poll(async () => (await bossState(page)).spirit, { timeout: 3500 })
    .toBeGreaterThan(0);
  // Check this deliberately dodged fan before the next attack is fired.
  await page.waitForTimeout(800);
  expect((await bossState(page)).hearts).toBe('♥♥♥');
  expect(errors).toEqual([]);
});

test('the timed stage completes and the gravity stage respects both its keys and coin quota', async ({
  page,
}) => {
  const errors = await startLevel(page, '3');
  await page.evaluate(() => {
    const scene = (window as any).__DECODIFY__.scene.getScene('Game');
    scene.player.body.reset(scene.level.goal.x, scene.level.goal.y - 10);
  });
  await page.waitForFunction(() => (window as any).__DECODIFY__.scene.isActive('Result'));
  expect(
    await page.evaluate(() => (window as any).__DECODIFY__.scene.getScene('Result').result.outcome),
  ).toBe('complete');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => {
    const game = (window as any).__DECODIFY__;
    return game.scene.isActive('Game') && game.scene.getScene('Game').levelDef.id === '1-4';
  });
  await page.keyboard.press('q');
  await expect
    .poll(() =>
      page.evaluate(() => (window as any).__DECODIFY__.scene.getScene('Game').player.flipY),
    )
    .toBe(true);
  await page.evaluate(() => {
    const scene = (window as any).__DECODIFY__.scene.getScene('Game');
    scene.player.body.reset(scene.level.goal.x, scene.level.goal.y);
  });
  await page.waitForTimeout(250);
  expect(await page.evaluate(() => (window as any).__DECODIFY__.scene.isActive('Game'))).toBe(true);

  // Recover both actual key objects by touching them, then collect the quota.
  for (const keyIndex of [0, 1]) {
    await page.evaluate((index) => {
      const scene = (window as any).__DECODIFY__.scene.getScene('Game');
      const key = scene.challenge.keys[index];
      scene.player.body.reset(key.x, key.y);
    }, keyIndex);
    await page.waitForFunction(
      (index) => !(window as any).__DECODIFY__.scene.getScene('Game').challenge.keys[index].visible,
      keyIndex,
    );
  }
  await page.evaluate(() => {
    const scene = (window as any).__DECODIFY__.scene.getScene('Game');
    for (const coin of scene.groups.coins.getChildren().slice(0, 13)) scene.handleCoin(coin);
    scene.player.setFlipY(false);
    scene.player.body.setGravityY(0);
    scene.player.body.reset(scene.level.goal.x, scene.level.goal.y - 10);
  });
  await page.waitForFunction(() => (window as any).__DECODIFY__.scene.isActive('Result'));
  expect(
    await page.evaluate(() => (window as any).__DECODIFY__.scene.getScene('Result').result.outcome),
  ).toBe('complete');
  expect(errors).toEqual([]);
});

test('locked direct starts are rejected and inverted runners stay inside the side boundary', async ({
  page,
}) => {
  await page.goto('/');
  await page.waitForFunction(() => (window as any).__DECODIFY__?.scene.isActive('LevelSelect'));
  await page.evaluate(() =>
    (window as any).__DECODIFY__.scene
      .getScene('LevelSelect')
      .scene.start('Game', { levelId: '1-5' }),
  );
  await page.waitForTimeout(250);
  expect(await page.evaluate(() => (window as any).__DECODIFY__.scene.isActive('Game'))).toBe(
    false,
  );
  expect(
    await page.evaluate(() => (window as any).__DECODIFY__.scene.isActive('LevelSelect')),
  ).toBe(true);
  await page.keyboard.press('u');
  await page.waitForTimeout(100);
  await page.keyboard.press('4');
  await page.waitForFunction(() => (window as any).__DECODIFY__.scene.isActive('Game'));
  await page.keyboard.press('q');
  await page.evaluate(() => {
    const scene = (window as any).__DECODIFY__.scene.getScene('Game');
    scene.player.body.reset(2, 150);
  });
  await page.keyboard.down('ArrowLeft');
  await page.waitForTimeout(450);
  await page.keyboard.up('ArrowLeft');
  expect(
    await page.evaluate(() => (window as any).__DECODIFY__.scene.getScene('Game').player.x),
  ).toBeGreaterThanOrEqual(16);
  await page.evaluate(() => {
    const scene = (window as any).__DECODIFY__.scene.getScene('Game');
    scene.player.body.reset(80, -140);
  });
  await page.waitForFunction(() => (window as any).__DECODIFY__.scene.getScene('Game').player.dead);
  await page.waitForFunction(() => {
    const scene = (window as any).__DECODIFY__.scene.getScene('Game');
    return !scene.player.dead && scene.player.y > 0;
  });
});
