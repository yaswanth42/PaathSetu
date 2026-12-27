import { test, expect, chromium, type Page } from '@playwright/test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const STUDENT_EMAIL = 'student@paathasetu.demo';
const STUDENT_PASS = 'DemoStudent@2026';

async function loginStudent(page: Page) {
  await page.goto('/login');
  await page.locator('#auth-email').fill(STUDENT_EMAIL);
  await page.locator('#auth-password').fill(STUDENT_PASS);
  await page.locator('form button[type="submit"]').click();
  await expect(page).toHaveURL(/\/$/);
}

test.describe('PaataSethu End-to-End QA Suite', () => {
  test('GUEST-01: Guest access across unified chat, Learn Mode, Exam Ready, Downloads, History & Settings', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

    await page.goto('/');
    await expect(page.getByPlaceholder(/Ask in Telugu or English/i)).toBeVisible();
    await page.goto('/learn');
    await expect(page.getByRole('heading', { name: 'Wave Motion & Types of Waves' })).toBeVisible();
    await page.goto('/exam');
    await expect(page.getByText('One-Page Quick Revision Summary')).toBeVisible();
    await page.goto('/downloads');
    await expect(page.getByRole('heading', { name: /Offline Downloads/i })).toBeVisible();
    await page.goto('/history');
    await expect(page.getByRole('heading', { name: 'Chat History' })).toBeVisible();
    await page.goto('/settings');
    await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();

    expect(errors).toEqual([]);
  });

  test('AUTH-01: Login & Signup validation, wrong password, student login persistence, and Sign Out', async ({ page }) => {
    const consoleErrors: string[] = [];
    page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });

    await page.goto('/login');
    // Invalid email rejected by HTML5
    await page.locator('#auth-email').fill('invalid-email');
    await page.locator('#auth-password').fill('abc');
    const validEmail = await page.locator('#auth-email').evaluate((el: HTMLInputElement) => el.validity.valid);
    expect(validEmail).toBe(false);

    // Wrong password rejected by backend (401)
    await page.locator('#auth-email').fill(STUDENT_EMAIL);
    await page.locator('#auth-password').fill('WrongPass@123');
    await page.locator('form button[type="submit"]').click();
    await expect(page.getByText(/Invalid email or password/i)).toBeVisible();

    // Valid student login -> redirects to home chat
    await loginStudent(page);
    await page.reload();
    await expect(page.getByPlaceholder(/Ask in Telugu or English/i)).toBeVisible();

    // Settings shows student profile & Sign Out works
    await page.goto('/settings');
    await expect(page.getByText(STUDENT_EMAIL)).toBeVisible();
    await page.getByRole('button', { name: /Sign Out/i }).click();
    await expect(page.getByRole('link', { name: /Log In|Sign In/i }).first()).toBeVisible();

    // Signup route renders cleanly
    await page.goto('/signup');
    await expect(page.locator('#auth-name')).toBeVisible();

    const unexpected = consoleErrors.filter((e) => !e.includes('401') && !e.includes('Unauthorized'));
    expect(unexpected).toEqual([]);
  });

  test('TUTOR-CHAT-01: Unified AI Tutor chat — Telugu, mixed, OOS refusal, Explain Simpler, Copy & invalid file check', async ({ page }) => {
    await loginStudent(page);
    const input = page.getByPlaceholder(/Ask in Telugu or English/i);
    const sendBtn = page.getByRole('button', { name: 'Send message' });

    // 1. Telugu question -> grounded citation
    const ask1 = page.waitForResponse((r) => r.url().includes('/api/tutor/ask') && r.request().method() === 'POST');
    await input.fill('తరంగ వేగం సూత్రం వివరించండి');
    await sendBtn.click();
    const body1 = await (await ask1).json();
    expect(body1.citations.length).toBeGreaterThanOrEqual(1);
    await expect(input).toHaveValue('');

    // 2. Mixed question -> grounded citation
    const ask2 = page.waitForResponse((r) => r.url().includes('/api/tutor/ask') && r.request().method() === 'POST');
    await input.fill('ఈ Frequency concept నాకు సులభంగా explain చేయండి');
    await sendBtn.click();
    const body2 = await (await ask2).json();
    expect(body2.citations.length).toBeGreaterThanOrEqual(1);
    await expect(input).toHaveValue('');

    // 3. Out-of-syllabus question -> exact Telugu refusal, zero citations
    const ask3 = page.waitForResponse((r) => r.url().includes('/api/tutor/ask') && r.request().method() === 'POST');
    await input.fill('Explain medieval feudal taxation laws in Europe');
    await sendBtn.click();
    const body3 = await (await ask3).json();
    expect(body3.evidence_status).toBe('not_found');
    expect(body3.citations).toEqual([]);
    await expect(page.getByText(/అందుబాటులో లేదు/).first()).toBeVisible();

    // 4. Explain Simpler action
    await page.getByRole('button', { name: 'Explain Simpler' }).first().click();
    await expect(page.getByText('Simpler Explanation').first()).toBeVisible();

    // 5. Invalid attachment extension rejected (.csv)
    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles({
      name: 'bad.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from('a,b,c'),
    });
    await expect(page.getByText(/Please upload a PDF/i)).toBeVisible();
  });

  test('HISTORY-01: Local & account Chat History search and clear/delete workflow', async ({ page }) => {
    await loginStudent(page);
    const input = page.getByPlaceholder(/Ask in Telugu or English/i);
    const sendBtn = page.getByRole('button', { name: 'Send message' });
    const ask = page.waitForResponse((r) => r.url().includes('/api/tutor/ask') && r.request().method() === 'POST');
    await input.fill('What is wavelength?');
    await sendBtn.click();
    await ask;

    await page.goto('/history');
    await expect(page.getByText(/wavelength/i).first()).toBeVisible();
    await page.getByPlaceholder(/Search conversations/i).fill('wavelength');
    await expect(page.getByText(/wavelength/i).first()).toBeVisible();
    await page.getByRole('button', { name: /Clear History/i }).click();
    await expect(page.getByText(/No chat history|No conversations/i).first()).toBeVisible();
  });

  test('LEARN-01: Learn Mode Telugu/English content, Bookmark toggle, Save Offline & embedded Doubt Chat', async ({ page }) => {
    await loginStudent(page);
    await page.goto('/learn');
    await expect(page.getByRole('heading', { name: 'Wave Motion & Types of Waves' })).toBeVisible();
    await expect(page.getByText('Original Concept')).toBeVisible();
    await expect(page.getByText('Simple Explanation')).toBeVisible();
    await expect(page.getByText('తరంగ చలనం').first()).toBeVisible();

    // Bookmark toggle
    const bmBtn = page.getByRole('button', { name: /Bookmark lesson|Remove bookmark/i });
    const beforeLabel = await bmBtn.getAttribute('aria-label');
    await bmBtn.click();
    await expect(bmBtn).not.toHaveAttribute('aria-label', beforeLabel || '');
    // Toggle back to restore clean demo state
    await bmBtn.click();

    // Save Offline button works
    await page.getByRole('button', { name: /Save Offline|Saved Offline/i }).click();
    await expect(page.getByText(/Saved offline/i).first()).toBeVisible();

    // Embedded Ask a Doubt chat
    const askDoubt = page.waitForResponse((r) => r.url().includes('/api/tutor/ask') && r.request().method() === 'POST');
    await page.getByPlaceholder(/Type your doubt about this lesson/i).fill('What is transverse wave?');
    await page.getByRole('button', { name: 'Send doubt' }).click();
    expect((await askDoubt).status()).toBe(200);
    await expect(page.getByText(/perpendicular/i).first()).toBeVisible();
  });

  test('EXAM-QUIZ-01: Exam Ready notes, Short/Long Qs, blank guard, submit quiz & Telugu misconception feedback', async ({ page }) => {
    await loginStudent(page);
    await page.goto('/exam');
    await expect(page.getByText('One-Page Quick Revision Summary')).toBeVisible();
    await expect(page.getByText(/v = fλ/).first()).toBeVisible();

    await page.getByRole('button', { name: /Short & Long Exam Qs/i }).click();
    await expect(page.getByText(/Derive the relation|mechanical and electromagnetic/i).first()).toBeVisible();

    await page.getByRole('button', { name: /Practice Quiz/i }).click();
    await page.getByRole('button', { name: /Submit Quiz/i }).click();
    await expect(page.getByText(/Please answer at least one question/i)).toBeVisible();

    const q1Wrong = page.getByRole('radio', { name: /meter \(m\)/i }).first();
    if (await q1Wrong.isVisible().catch(() => false)) {
      await q1Wrong.check();
    } else {
      await page.getByText('meter (m)', { exact: true }).first().click();
    }
    await page.getByText('Perpendicular to wave propagation').first().click();
    await page.getByRole('button', { name: /Submit Quiz/i }).click();
    await expect(page.getByText(/%/).first()).toBeVisible();
    await expect(page.getByText(/Misconception|గందరగోళానికి/i).first()).toBeVisible();
  });

  test('RESP-A11Y-01: All 7 routes responsive at 375x812, 768x1024, 1366x768 with zero overflow or console errors', async ({ page }) => {
    const errors: string[] = [];
    const failedReqs: string[] = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('response', (r) => { if (r.status() >= 400) failedReqs.push(`${r.status()} ${r.url()}`); });

    const routes = ['/', '/learn', '/exam', '/downloads', '/history', '/settings', '/login'];
    const viewports = [
      { name: 'mobile', width: 375, height: 812 },
      { name: 'tablet', width: 768, height: 1024 },
      { name: 'desktop', width: 1366, height: 768 },
    ];

    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      for (const route of routes) {
        await page.goto(route);
        await page.waitForLoadState('networkidle');
        const info = await page.evaluate(() => ({
          bodyLen: document.body.innerText.trim().length,
          scrollW: document.documentElement.scrollWidth,
          innerW: window.innerWidth,
        }));
        expect(info.bodyLen, `${vp.name} ${route} blank`).toBeGreaterThan(20);
        expect(info.scrollW, `${vp.name} ${route} overflow (${info.scrollW} > ${info.innerW})`).toBeLessThanOrEqual(info.innerW + 2);
      }
    }

    // Keyboard Tab focus works on Settings
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto('/settings');
    await page.keyboard.press('Tab');
    const tag = await page.evaluate(() => document.activeElement?.tagName || '');
    expect(['A', 'BUTTON', 'INPUT', 'SELECT']).toContain(tag);

    expect(errors, `Console errors: ${errors.join(' | ')}`).toEqual([]);
    expect(failedReqs, `Failed API requests: ${failedReqs.join(' | ')}`).toEqual([]);
  });

  test('PWA-OFFLINE-01: Production SW v2, Save Offline, offline reload, restart persistence & reconnect', async () => {
    const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ps-new-offline-'));
    let ctx = await chromium.launchPersistentContext(userDataDir, {
      channel: 'chrome',
      headless: true,
      viewport: { width: 1366, height: 768 },
    });
    try {
      const page = ctx.pages()[0] || (await ctx.newPage());
      await page.goto('http://localhost:4173/learn');
      await expect(page.getByRole('heading', { name: 'Wave Motion & Types of Waves' })).toBeVisible();

      const swInfo = await page.evaluate(async () => {
        let reg = await navigator.serviceWorker.getRegistration();
        for (let i = 0; i < 20 && (!reg || !reg.active); i++) {
          await new Promise((r) => setTimeout(r, 250));
          reg = await navigator.serviceWorker.getRegistration();
        }
        return { state: reg?.active?.state || null, keys: await caches.keys() };
      });
      expect(swInfo.state).toBe('activated');
      expect(swInfo.keys.some((k) => k.includes('paatasethu'))).toBe(true);

      await page.getByRole('button', { name: /Save Offline/i }).click();
      await expect(page.getByText(/Saved offline/i).first()).toBeVisible();

      await ctx.setOffline(true);
      await page.goto('http://localhost:4173/downloads');
      await expect(page.getByText('Available Offline')).toBeVisible();

      await page.goto('http://localhost:4173/learn');
      await expect(page.getByText('తరంగ చలనం').first()).toBeVisible();
      await page.reload();
      await expect(page.getByText('తరంగ చలనం').first()).toBeVisible();

      await ctx.close();
      ctx = await chromium.launchPersistentContext(userDataDir, {
        channel: 'chrome',
        headless: true,
        offline: true,
        viewport: { width: 1366, height: 768 },
      });
      const page2 = ctx.pages()[0] || (await ctx.newPage());
      await page2.goto('http://localhost:4173/learn');
      await expect(page2.getByText('తరంగ చలనం').first()).toBeVisible();

      await ctx.setOffline(false);
      await page2.goto('http://localhost:4173/downloads');
      await expect(page2.getByText('Online').first()).toBeVisible();
    } finally {
      await ctx.close();
      try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch {}
    }
  });
});
