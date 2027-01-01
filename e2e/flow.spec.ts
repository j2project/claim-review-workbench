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

test('C16 each AI flag says in words that nobody has checked it, until somebody has', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const words = 'AI draft, not checked yet';
  await page.goto('/#/claim/CLM-2057');
  const first = page.locator('#flag-2057-1'),
    second = page.locator('#flag-2057-2');
  // As a screen reader is given it: the words are there, and they come before the flag’s name.
  await expect(first).toMatchAriaSnapshot(`
    - listitem:
      - paragraph: AI draft, not checked yet
      - heading /units/ [level=3]
  `);
  await expect(second).toContainText(words);
  await page.getByRole('button', { name: 'Pay 3 units' }).click();
  await expect(first).toContainText('You agreed');
  await expect(first).not.toContainText(words);
  await expect(second).toContainText(words);
  await first.getByRole('button', { name: 'Decide again' }).click();
  await expect(first).toContainText(words);

  // Also when the AI can't tell: it still raised the flag.
  await page.goto('/#/claim/CLM-2078');
  await expect(page.locator('.flag')).toContainText(words);

  // A flag that a person adds is theirs.
  await page.goto('/#/claim/CLM-2085');
  await page.getByRole('button', { name: 'Flag line 1 yourself' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('radio', { name: /Remove this line/ }).check();
  await dialog.getByRole('textbox', { name: 'Your reason' }).fill('Not in the note');
  await dialog.getByRole('button', { name: 'Save my choice' }).click();
  await expect(page.locator('.flag')).toContainText('Flagged by you');
  await expect(page.locator('.flag')).not.toContainText(words);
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

test('a key that is held down decides on one flag, not on the next', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/#/claim/CLM-2057');
  await page.getByRole('heading', { name: 'What to look at' }).waitFor();
  // Playwright marks every press after the first as a repeat, the way a keyboard does.
  for (let i = 0; i < 4; i++) await page.keyboard.down('a');
  await page.keyboard.up('a');
  await expect(page.getByText('You agreed: pay 3 units.')).toBeVisible();
  await expect(page.locator('#flag-2057-2')).toHaveAttribute('data-state', 'draft');
  // A new press is a new decision.
  await page.keyboard.press('a');
  await expect(page.locator('#flag-2057-2')).toHaveAttribute('data-state', 'checked');
});

test('nobody can pay for more units than were billed', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/#/claim/CLM-2057');
  await page.getByRole('button', { name: 'Something else' }).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('radio', { name: /Change the units/ }).check();
  await dialog.getByRole('textbox', { name: 'Your reason' }).fill('Counted again');
  for (const units of ['9', '4']) {
    await dialog.getByRole('textbox', { name: 'Units to pay' }).fill(units);
    await dialog.getByRole('button', { name: 'Save my choice' }).click();
    await expect(dialog.getByText('at least 1 and below 4')).toBeVisible();
  }
  await dialog.getByRole('textbox', { name: 'Units to pay' }).fill('2');
  await dialog.getByRole('button', { name: 'Save my choice' }).click();
  await expect(page.getByText('You chose: pay 2 units.')).toBeVisible();
});

test('Undo is still there after a minute', async ({ page }) => {
  await page.clock.install();
  await page.goto('/#/claim/CLM-2041');
  await finishTwice(page);
  await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible();
  await page.clock.fastForward(60_000);
  await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible();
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
