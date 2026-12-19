import { expect, test } from './fixtures';

const QUESTION = 'Is the salmon fresh today?';
const REPLY = 'Yes, caught this morning.';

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
  },
);
