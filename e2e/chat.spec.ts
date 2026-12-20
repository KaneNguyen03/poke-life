import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseEnv } from 'node:util';
import type { Page } from '@playwright/test';
import { expect, test, visitorAddress } from './fixtures';

const DEV_PASSWORD = parseEnv(
  readFileSync(resolve(__dirname, '..', '.env'), 'utf8'),
).DEV_ACCOUNT_PASSWORD;

const QUESTION = 'Is the salmon fresh today?';
const REPLY = 'Yes, caught this morning.';

const threadIdOf = (page: Page) =>
  page
    .waitForResponse(
      (response) =>
        response.request().method() === 'GET' &&
        new URL(response.url()).pathname === '/api/v1/chat/thread',
    )
    .then(async (response) => ((await response.json()) as { id: string }).id);

async function ask(customer: Page, body: string) {
  await customer.getByRole('button', { name: 'Chat with us' }).click();
  const drawer = customer.getByRole('dialog', { name: 'Support chat' });
  await drawer.getByLabel('Your message').fill(body);
  await drawer.getByRole('button', { name: 'Send' }).click();
  await expect(drawer.getByRole('list', { name: 'Messages' })).toContainText(body);
  return drawer.getByRole('list', { name: 'Messages' });
}

test.describe(
  'the support chat',
  { annotation: { type: 'allure.label.feature', description: 'Chat' } },
  () => {
    test('a customer’s question reaches the admin inbox unread within 2 s, the reply reaches the drawer within 2 s, the drawer works by keyboard, and both messages stay after both tabs reload', async ({
      page,
      shop,
    }) => {
      await page.goto('/');
      await shop.startDemo();
      const { adminPage } = await shop.openAdminView();
      await adminPage
        .getByRole('navigation', { name: 'Admin' })
        .getByRole('link', { name: 'Support inbox' })
        .click();
      await expect(adminPage.getByText('No conversations yet.')).toBeVisible();

      const launcher = page.getByRole('button', { name: 'Chat with us' });
      await launcher.focus();
      await page.keyboard.press('Enter');
      const drawer = page.getByRole('dialog', { name: 'Support chat' });
      await expect(drawer.getByText(/^No messages yet\./)).toBeVisible();
      const focusedBehindTheDrawer: string[] = [];
      for (let step = 0; step < 6; step += 1) {
        await page.keyboard.press('Tab');
        const outside = await page.evaluate(() => {
          const focused = document.activeElement;
          return focused === document.body || focused?.closest('dialog')
            ? null
            : focused?.outerHTML;
        });
        if (outside) focusedBehindTheDrawer.push(outside);
      }
      expect(focusedBehindTheDrawer).toEqual([]);

      await drawer.getByLabel('Your message').fill(QUESTION);
      await drawer.getByRole('button', { name: 'Send' }).click();
      await expect(drawer.getByRole('list', { name: 'Messages' })).toContainText(QUESTION);
      const thread = adminPage.getByRole('button', { name: /^Demo guest/ });
      await expect(thread).toContainText('Unread', { timeout: 2_000 });

      await thread.hover();
      await expect(thread).toContainText('Unread');
      await thread.click();
      await expect(thread).not.toContainText('Unread');
      await expect(adminPage.getByRole('list', { name: 'Messages' })).toContainText(QUESTION);
      await adminPage.getByLabel('Your message').fill(REPLY);
      await adminPage.getByRole('button', { name: 'Send' }).click();
      await expect(drawer.getByRole('list', { name: 'Messages' })).toContainText(REPLY, {
        timeout: 2_000,
      });

      await page.keyboard.press('Escape');
      await expect(drawer).toBeHidden();
      await expect(launcher).toBeFocused();

      await Promise.all([page.reload(), adminPage.reload()]);
      await page.getByRole('button', { name: 'Chat with us' }).click();
      await expect(page.getByRole('list', { name: 'Messages' })).toContainText(
        new RegExp(`${QUESTION.replace('?', '\\?')}.*${REPLY}`),
      );
      await adminPage.getByRole('button', { name: /^Demo guest/ }).click();
      await expect(adminPage.getByRole('list', { name: 'Messages' })).toContainText(
        new RegExp(`${QUESTION.replace('?', '\\?')}.*${REPLY}`),
      );
    });

    test('a reply typed for one customer stays with that customer: another thread opens with an empty field, and Send goes to the thread on screen', async ({
      page,
      shop,
      browser,
    }, testInfo) => {
      const visitor = { extraHTTPHeaders: { 'cf-connecting-ip': visitorAddress(testInfo) } };
      const firstThread = threadIdOf(page);
      await page.goto('/');
      await shop.startDemo();
      const first = await firstThread;
      const firstMessages = await ask(page, 'From the first customer');

      const otherWindow = await browser.newContext(visitor);
      const second = await otherWindow.newPage();
      await second.goto('/');
      const secondThread = threadIdOf(second);
      await second.getByRole('button', { name: 'Try the demo' }).click();
      const secondId = await secondThread;
      const secondMessages = await ask(second, 'From the second customer');

      const office = await browser.newContext(visitor);
      const admin = await office.newPage();
      await admin.goto('/admin/login');
      await admin.getByLabel('Email').fill('admin@dev.poke');
      await admin.getByLabel('Password').fill(DEV_PASSWORD ?? '');
      await admin.locator('main form button[type="submit"]').click();
      await admin.waitForURL(/\/admin$/);
      await admin
        .getByRole('navigation', { name: 'Admin' })
        .getByRole('link', { name: 'Support inbox' })
        .click();
      const field = admin.getByLabel('Your message');
      await admin.locator(`[data-thread-id="${first}"]`).click();
      await field.fill('Draft typed for the first customer');
      await admin.locator(`[data-thread-id="${secondId}"]`).click();
      await expect(field).toHaveValue('');
      await field.fill('Reply for the second customer');
      await admin.getByRole('button', { name: 'Send' }).click();

      await expect(secondMessages).toContainText('Reply for the second customer');
      const stored = await shop.customerGet('/api/v1/chat/thread/messages');
      expect((stored.body as { body: string }[]).map((each) => each.body)).toEqual([
        'From the first customer',
      ]);
      await expect(firstMessages).not.toContainText('Reply for the second customer');
      await otherWindow.close();
      await office.close();
    });

    test('the launcher floats in its own region on every page and stays above the builder’s bar on a phone', async ({
      page,
      shop,
    }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto('/');
      await shop.startDemo();
      const launcher = page
        .getByRole('complementary', { name: 'Support chat' })
        .getByRole('button', { name: 'Chat with us' });
      await expect(launcher).toBeInViewport();
      await page.getByRole('banner').getByRole('link', { name: 'Build a bowl' }).click();
      await expect(launcher).toBeInViewport();
      const [floating, bar] = await Promise.all([
        launcher.boundingBox(),
        page.getByTestId('bowl-summary').boundingBox(),
      ]);
      expect((floating?.y ?? 0) + (floating?.height ?? 0)).toBeLessThanOrEqual(bar?.y ?? 0);
    });
  },
);
