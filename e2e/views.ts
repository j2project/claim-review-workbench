import type { Page } from '@playwright/test';

export interface View {
  name: string;
  path: string;
  go?: (page: Page) => Promise<void>;
}

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name }).first();

export async function finishTwice(page: Page) {
  await button(page, 'Remove this line').click();
  await button(page, 'Pay with changes').click();
}

export const VIEWS: readonly View[] = [
  { name: 'Claims', path: '/' },
  { name: 'One flag', path: '/#/claim/CLM-2041' },
  {
    name: 'Two flags, one decided',
    path: '/#/claim/CLM-2057',
    go: async (p) => {
      await button(p, 'Pay 3 units').click();
    },
  },
  {
    name: 'AI can’t tell',
    path: '/#/claim/CLM-2078',
    go: async (p) => {
      await button(p, 'Choose').click();
      await p.getByRole('button', { name: 'Save my choice' }).click();
    },
  },
  {
    name: 'Second review',
    path: '/#/claim/CLM-2078',
    go: async (p) => {
      await button(p, 'Choose').click();
      await p.getByRole('radio', { name: /Remove this line/ }).check();
      await p.getByRole('textbox', { name: 'Your reason' }).fill('The sheet can’t be read');
      await button(p, 'Save my choice').click();
      await button(p, 'Send for a second review').click();
    },
  },
  {
    name: 'Keyboard help',
    path: '/#/claim/CLM-2041',
    go: async (p) => {
      await p.getByRole('heading', { name: 'What to look at' }).waitFor();
      await p.keyboard.press('?');
      await p.getByRole('dialog').waitFor();
    },
  },
  { name: 'No flags', path: '/#/claim/CLM-2085' },
  { name: 'Finished', path: '/#/claim/CLM-2041', go: finishTwice },
];
