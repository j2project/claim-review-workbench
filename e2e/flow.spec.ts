import { expect, test } from '@playwright/test';
import { finishTwice } from './views';

test('a reviewer catches the AI being wrong, and the claim is paid correctly', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.getByRole('link', { name: /Northside Physical Therapy/ }).click();
  await expect(page.locator('mark')).toContainText('10:00 to 10:45');
  await page.getByRole('button', { name: 'Pay 3 units' }).click();
  await expect(page.getByText('To pay $185')).toBeVisible();
  await page.getByRole('button', { name: 'Turn it down' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Turn it down' }).click();
  await expect(page.getByText('Choose a reason first.')).toBeVisible();
  await page.getByRole('radio', { name: /other words/ }).check();
  await page.getByRole('dialog').getByRole('button', { name: 'Turn it down' }).click();
  await page.getByRole('button', { name: 'Pay with changes' }).click();
  await expect(page.getByRole('heading', { name: 'Pay with changes' })).toBeVisible();
  await expect(page.getByText('4 to 3 units')).toBeVisible();
});

test('works from the keyboard alone', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/#/claim/CLM-2057');
  await page.getByRole('heading', { name: 'What to look at' }).waitFor();
  await page.keyboard.press('a');
  await expect(page.getByText('You agreed: pay 3 units.')).toBeVisible();
  await page.keyboard.press('d');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await page.keyboard.press('?');
  await page.getByRole('checkbox', { name: /single-letter keys/ }).uncheck();
  await page.keyboard.press('Escape');
  await page.keyboard.press('d');
  await expect(page.getByRole('dialog')).toBeHidden();
});

test('finishing can be undone, and stays offered until it is closed', async ({ page }) => {
  await page.goto('/#/claim/CLM-2041');
  await finishTwice(page);
  await expect(page.getByRole('heading', { name: 'Pay with changes' })).toBeVisible();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByRole('heading', { name: 'What to look at' })).toBeVisible();
});

test('on a phone, the evidence opens over the claim and focus comes back', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/#/claim/CLM-2041');
  const open = page.getByRole('button', { name: 'Open source' });
  await open.click();
  await expect(page.getByRole('dialog').locator('mark')).toContainText('Blood drawn once');
  await page.keyboard.press('Escape');
  await expect(open).toBeFocused();
});

test('the browser tab counts what is waiting', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle('(5) Claims to review | Claim Review');
  await page.getByRole('link', { name: /Lakeside/ }).click();
  await expect(page).toHaveTitle('CLM-2041: 1 to decide | Claim Review');
});

test.describe('with motion on', () => {
  test.use({ reducedMotion: 'no-preference' });
  test('the AI says what it is reading the first time, and not again', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: /Lakeside/ }).click();
    await expect(page.getByText('Comparing each line with the record')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'What to look at' })).toBeVisible();
    await page.getByRole('link', { name: 'All claims' }).click();
    await page.getByRole('link', { name: /Lakeside/ }).click();
    await expect(page.getByRole('heading', { name: 'What to look at' })).toBeVisible({
      timeout: 900,
    });
  });
});

test('focus moves on after each decision instead of falling to the top', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/#/claim/CLM-2057');
  await page.getByRole('button', { name: 'Turn it down' }).first().click();
  await page.getByRole('radio', { name: /plan allows/ }).check();
  await page.getByRole('dialog').getByRole('button', { name: 'Turn it down' }).click();
  await expect(page.locator('#flag-2057-2')).toBeFocused();
  await page.getByRole('button', { name: 'Remove this line' }).click();
  await expect(page.getByRole('group', { name: 'Where this review stands' })).toBeFocused();
});

test('on a phone, a message never covers the bar that shows progress', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/#/claim/CLM-2057');
  await page.getByRole('button', { name: 'Pay 3 units' }).click();
  const message = page.getByRole('region', { name: 'Notifications' }).getByRole('listitem');
  await expect(message).toBeVisible();
  for (const y of [0, 100_000]) {
    await page.evaluate((to) => window.scrollTo(0, to), y);
    await expect(async () => {
      const [m, bar] = [await message.boundingBox(), await page.locator('.verdict').boundingBox()];
      expect((m?.y ?? 0) + (m?.height ?? 0)).toBeLessThanOrEqual(bar?.y ?? 0);
    }).toPass();
  }
});
