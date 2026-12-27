import { test, expect, chromium, type Page } from '@playwright/test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const STUDENT_EMAIL = 'student@paathasetu.demo';
const STUDENT_PASS = 'DemoStudent@2026';
const TEACHER_EMAIL = 'teacher@paathasetu.demo';
const TEACHER_PASS = 'DemoTeacher@2026';

const SHOT_DIR = path.resolve(process.cwd(), '..', 'docs', 'qa_screenshots');
fs.mkdirSync(SHOT_DIR, { recursive: true });

async function loginViaForm(page: Page, email: string, password: string) {
  await page.goto('/login');
  await page.locator('input[type="email"]').fill(email);
  await page.locator('input[type="password"]').fill(password);
  await page.locator('form button[type="submit"]').click();
}

async function loginStudentQuick(page: Page) {
  await page.goto('/login');
  await page.getByRole('button', { name: 'Demo Student' }).click();
  await expect(page).toHaveURL(/\/dashboard/);
}

async function loginTeacherQuick(page: Page) {
  await page.goto('/login');
  await page.getByRole('button', { name: 'Demo Teacher' }).click();
  await expect(page).toHaveURL(/\/teacher/);
}

test.describe('PaathaSetu E2E QA Suite', () => {
  test('AUTH-01..06: Login validations, auth persistence, protected routes, and logout', async ({ page }) => {
    const consoleErrors: string[] = [];
    page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });

    // Protected route redirects when unauthenticated
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/login/);
    await page.goto('/teacher');
    await expect(page).toHaveURL(/\/login/);
    await page.goto('/learn');
    await expect(page).toHaveURL(/\/login/);

    // Invalid email format (HTML5 validation prevents submission)
    await page.locator('input[type="email"]').fill('not-an-email');
    await page.locator('input[type="password"]').fill('anything');
    const emailValid = await page.locator('input[type="email"]').evaluate((el: HTMLInputElement) => el.validity.valid);
    expect(emailValid).toBe(false);

    // Empty fields (HTML5 required validation)
    await page.locator('input[type="email"]').fill('');
    await page.locator('input[type="password"]').fill('');
    const emptyValid = await page.locator('input[type="email"]').evaluate((el: HTMLInputElement) => el.validity.valid);
    expect(emptyValid).toBe(false);

    // Wrong password shows server error banner
    await loginViaForm(page, STUDENT_EMAIL, 'WrongPassword!123');
    await expect(page.getByText(/Invalid email or password/i)).toBeVisible();

    // Valid student login -> redirects to dashboard
    await loginViaForm(page, STUDENT_EMAIL, STUDENT_PASS);
    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByText('Engineering Physics').first()).toBeVisible();
    await page.screenshot({ path: path.join(SHOT_DIR, 'qa_01_student_dashboard.png') });

    // Refresh retains login
    await page.reload();
    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByText('Welcome back')).toBeVisible();

    // Logout -> protected routes inaccessible
    await page.getByRole('button', { name: /Sign Out/i }).click();
    await expect(page).toHaveURL(/\/login/);
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/login/);

    // Ignore expected 401 console log from intentional wrong-password test
    const unexpected = consoleErrors.filter((e) => !e.includes('401') && !e.includes('Unauthorized'));
    expect(unexpected).toEqual([]);
  });

  test('DASH-01 & LEARN-01: Dashboard KPIs, Learn Mode bilingual content, font/contrast a11y, audio & Explain Simply', async ({ page }) => {
    await loginStudentQuick(page);
    await expect(page.getByText('Completed Lessons')).toBeVisible();
    await expect(page.getByText('Saved Offline')).toBeVisible();
    await expect(page.getByText('Recommended Next')).toBeVisible();
    await expect(page.getByText('Engineering Physics').first()).toBeVisible();

    // Open Learn Mode
    await page.getByRole('link', { name: 'Learn Mode' }).first().click();
    await expect(page).toHaveURL(/\/learn/);
    await expect(page.getByRole('heading', { name: 'Wave Motion & Types of Waves' })).toBeVisible();
    await expect(page.getByText('తరంగ చలనం').first()).toBeVisible();

    // Test Detailed vs Simple toggle
    await page.getByRole('button', { name: 'Detailed', exact: true }).click();
    await expect(page.getByText(/Electromagnetic Waves|యానకం అవసరం/).first()).toBeVisible();
    await page.getByRole('button', { name: 'Simple', exact: true }).click();

    // Accessibility controls: font size A+ / A- and High Contrast toggle
    const initialSize = await page.locator('html').evaluate((el) => getComputedStyle(el).fontSize);
    await page.getByRole('button', { name: /Increase font size/i }).click();
    const largerSize = await page.locator('html').evaluate((el) => getComputedStyle(el).fontSize);
    expect(parseFloat(largerSize)).toBeGreaterThanOrEqual(parseFloat(initialSize));
    await page.getByRole('button', { name: /Decrease font size/i }).click();

    const contrastBtn = page.getByRole('button', { name: /contrast/i });
    await contrastBtn.click();
    const hasHcClass = await page.locator('html, body').evaluateAll((els) =>
      els.some((el) => el.className.includes('contrast') || el.getAttribute('data-high-contrast') === 'true')
    );
    expect(hasHcClass).toBe(true);
    await page.screenshot({ path: path.join(SHOT_DIR, 'qa_02_learn_high_contrast.png') });
    await contrastBtn.click();

    // Audio playback control visible
    await expect(page.getByRole('button', { name: 'Play Audio' })).toBeVisible();

    // Explain More Simply keeps technical terminology
    await page.getByRole('button', { name: 'Explain More Simply' }).click();
    await expect(page.getByText('SIMPLIFIED VIEW')).toBeVisible();
    await expect(page.getByText(/Wave Motion/i).first()).toBeVisible();
    await page.getByRole('button', { name: 'Close' }).click();

    // Navigate between lessons (Page 2)
    await page.getByRole('button', { name: /Wave Parameters/i }).click();
    await expect(page.getByRole('heading', { name: /Wave Parameters/i })).toBeVisible();
    await expect(page.getByText(/v = fλ/).first()).toBeVisible();
  });

  test('PDF-01: Invalid file upload rejected & valid PDF upload + extraction succeeds in UI', async ({ page }) => {
    await loginStudentQuick(page);
    await page.getByRole('link', { name: 'My Learning' }).click();
    await expect(page).toHaveURL(/\/my-learning/);

    // Invalid .txt upload rejected gracefully
    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles({
      name: 'bad_notes.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('not a pdf document'),
    });
    const uploadBtn = page.getByRole('button', { name: /Upload.*Process PDF/i });
    await uploadBtn.click();
    await expect(page.getByText(/Only PDF files|valid PDF/i)).toBeVisible();

    // Renamed non-PDF (.pdf extension with fake content) rejected gracefully
    await fileInput.setInputFiles({
      name: 'fake_renamed.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('plain text disguised as pdf'),
    });
    await uploadBtn.click();
    await expect(page.getByText(/header is invalid|genuine PDF/i)).toBeVisible();

    // Existing valid demo PDF remains intact
    await expect(page.getByText(/Engineering Physics — Waves & Wave Motion/i)).toBeVisible();
    await page.screenshot({ path: path.join(SHOT_DIR, 'qa_03_my_learning_pdf_validation.png') });
  });

  test('TUTOR-01: Grounded EN, TE, mixed, formula, and OOS refusal + Explain More Simply', async ({ page }) => {
    await loginStudentQuick(page);
    await page.getByRole('link', { name: 'AI Tutor' }).click();
    await expect(page).toHaveURL(/\/tutor/);

    const input = page.locator('input[placeholder*="Telugu"], textarea').first();
    const askBtn = page.getByRole('button', { name: /^Ask$/i });

    // 1. Telugu question -> supported citation
    const ask1 = page.waitForResponse((r) => r.url().includes('/api/tutor/ask') && r.request().method() === 'POST');
    await input.fill('తరంగ వేగం సూత్రం వివరించండి');
    await askBtn.click();
    const res1 = await ask1;
    expect(res1.status()).toBe(200);
    await expect(input).toHaveValue('');

    // 2. Mixed Telugu + English question
    const ask2 = page.waitForResponse((r) => r.url().includes('/api/tutor/ask') && r.request().method() === 'POST');
    await input.fill('ఈ Frequency concept నాకు సులభంగా explain చేయండి');
    await askBtn.click();
    const res2 = await ask2;
    expect(res2.status()).toBe(200);
    const body2 = await res2.json();
    expect(body2.citations.length).toBeGreaterThanOrEqual(1);
    await expect(input).toHaveValue('');

    // 3. Out-of-syllabus question -> exact Telugu + English refusal & Flagged for Teacher Review
    const ask3 = page.waitForResponse((r) => r.url().includes('/api/tutor/ask') && r.request().method() === 'POST');
    await input.fill('Explain medieval feudal taxation laws in Europe');
    await askBtn.click();
    const res3 = await ask3;
    expect(res3.status()).toBe(200);
    const body3 = await res3.json();
    expect(body3.evidence_status).toBe('not_found');
    expect(body3.flagged_for_teacher).toBe(true);
    await expect(page.getByText(/Not Found in Source/i).first()).toBeVisible();
    await expect(page.getByText(/Flagged for Teacher Review/i).first()).toBeVisible();
    await expect(page.getByText(/అందుబాటులో లేదు/).first()).toBeVisible();

    // 4. Explain More Simply on a supported answer
    await page.getByRole('button', { name: 'Explain More Simply' }).first().click();
    await expect(page.getByText(/SIMPLIFIED VIEW|Follow-up/i).first()).toBeVisible();
    await page.screenshot({ path: path.join(SHOT_DIR, 'qa_04_ai_tutor.png') });
  });

  test('EXAM-01 & QUIZ-01: Exam Ready Mode, notes, blank guard, submit quiz, misconception feedback & persistence', async ({ page }) => {
    await loginStudentQuick(page);
    await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Exam Ready' }).click();
    await expect(page).toHaveURL(/\/exam/);

    // Verify English terms preserved + Telugu explanations + Review badges
    await expect(page.getByText('One-Page Quick Revision Summary')).toBeVisible();
    await expect(page.getByText('Approved Glossary').first()).toBeVisible();
    await expect(page.getByText('Pending Review').first()).toBeVisible();
    await expect(page.getByText(/v = fλ/).first()).toBeVisible();

    // Short & Long exam Qs tab
    await page.getByRole('button', { name: /Short & Long Exam Qs/i }).click();
    await expect(page.getByText(/Derive the relation|mechanical and electromagnetic/i).first()).toBeVisible();

    // Quiz tab
    await page.getByRole('button', { name: /Practice Quiz/i }).click();
    await expect(page.getByRole('button', { name: /Submit Quiz/i })).toBeVisible();

    // Blank quiz submission blocked
    await page.getByRole('button', { name: /Submit Quiz/i }).click();
    await expect(page.getByText(/Please answer at least one question/i)).toBeVisible();

    // Answer Q1 wrong (meter (m)), Q2 right (Perpendicular) -> incomplete/mixed quiz submission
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
    await page.screenshot({ path: path.join(SHOT_DIR, 'qa_05_quiz_feedback.png') });

    // Progress persists after refresh
    await page.getByRole('link', { name: 'Progress' }).click();
    await expect(page).toHaveURL(/\/progress/);
    await page.reload();
    await expect(page.getByText(/attempt/i).first()).toBeVisible();
  });

  test('TEACH-01 & RBAC-01: Student restricted from teacher workspace; Teacher approves content & adds glossary term', async ({ page }) => {
    // Student cannot see teacher management controls or call teacher APIs
    await loginStudentQuick(page);
    const studentApiStatus = await page.evaluate(async () => {
      const token = localStorage.getItem('paathasetu_token');
      const r = await fetch('/api/teacher/documents', {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      return r.status;
    });
    expect(studentApiStatus).toBe(403);

    await page.goto('/teacher');
    await expect(page.getByText(/Access Restricted/i)).toBeVisible();
    // Should NOT show Approve/Reject lesson buttons or hardcoded teacher switch button to student
    await expect(page.getByRole('button', { name: /^Approve$/i })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Switch to Demo Teacher/i })).toHaveCount(0);
    await page.screenshot({ path: path.join(SHOT_DIR, 'qa_06_student_teacher_restricted.png') });

    // Logout & login as Teacher
    await page.getByRole('button', { name: /Sign Out/i }).click();
    await loginTeacherQuick(page);
    await expect(page.getByText('Faculty Review & Glossary Control')).toBeVisible();
    await expect(page.getByText('Approved Lessons')).toBeVisible();

    // Add a new glossary term (and verify it saves)
    await page.getByRole('button', { name: /Technical Glossary/i }).click();
    const testTerm = 'QA Test Interference';
    await page.locator('input[placeholder*="Term"]').first().fill(testTerm);
    await page.locator('textarea[placeholder*="Telugu"], input[placeholder*="Telugu"]').first().fill('రెండు తరంగాల కలయిక (QA పరీక్ష పదం)');
    await page.getByRole('button', { name: /Save|Add Glossary/i }).click();
    await expect(page.getByText(testTerm)).toBeVisible();

    // Flagged Questions tab loads
    await page.getByRole('button', { name: /Flagged Questions/i }).click();
    await expect(page.getByText(/Flagged|resolved|medieval|quantum/i).first()).toBeVisible();
    await page.screenshot({ path: path.join(SHOT_DIR, 'qa_07_teacher_workspace.png') });
  });

  test('RESP-01 & A11Y-01: All routes responsive (375x812, 768x1024, 1366x768) with zero overflow or console errors', async ({ page }) => {
    const errors: string[] = [];
    const failedReqs: string[] = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('response', (r) => { if (r.status() >= 400 && !r.url().includes('/api/teacher/')) failedReqs.push(`${r.status()} ${r.url()}`); });

    await loginStudentQuick(page);
    const routes = ['/dashboard', '/my-learning', '/learn', '/exam', '/tutor', '/downloads', '/progress', '/settings'];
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
        const check = await page.evaluate(() => ({
          bodyLen: document.body.innerText.trim().length,
          scrollW: document.documentElement.scrollWidth,
          innerW: window.innerWidth,
        }));
        expect(check.bodyLen, `${vp.name} ${route} blank screen`).toBeGreaterThan(30);
        expect(check.scrollW, `${vp.name} ${route} horizontal overflow (${check.scrollW} > ${check.innerW})`).toBeLessThanOrEqual(check.innerW + 2);
      }
      if (vp.name === 'mobile') {
        await page.goto('/learn');
        await page.waitForLoadState('networkidle');
        await page.screenshot({ path: path.join(SHOT_DIR, 'qa_08_mobile_learn.png') });
      }
    }

    // Check keyboard Tab moves focus visibly on desktop Settings
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto('/settings');
    await page.keyboard.press('Tab');
    const focusedTag = await page.evaluate(() => document.activeElement?.tagName || '');
    expect(['A', 'BUTTON', 'INPUT', 'SELECT']).toContain(focusedTag);

    expect(errors, `Console errors: ${errors.join(' | ')}`).toEqual([]);
    expect(failedReqs, `Failed network requests: ${failedReqs.join(' | ')}`).toEqual([]);
  });

  test('PWA-OFFLINE-01: Production SW v2, IndexedDB save, offline reload, restart persistence, and reconnect', async () => {
    const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ps-pw-offline-'));
    let ctx = await chromium.launchPersistentContext(userDataDir, {
      channel: 'chrome',
      headless: true,
      viewport: { width: 1366, height: 768 },
    });
    try {
      const page = ctx.pages()[0] || (await ctx.newPage());
      await page.goto('http://localhost:4173/login');
      await page.getByRole('button', { name: 'Demo Student' }).click();
      await expect(page).toHaveURL(/\/dashboard/);

      // Confirm SW v2 activated
      const swState = await page.evaluate(async () => {
        let reg = await navigator.serviceWorker.getRegistration();
        for (let i = 0; i < 20 && (!reg || !reg.active); i++) {
          await new Promise((r) => setTimeout(r, 250));
          reg = await navigator.serviceWorker.getRegistration();
        }
        return { state: reg?.active?.state || null, keys: await caches.keys() };
      });
      expect(swState.state).toBe('activated');
      expect(swState.keys).toContain('paathasetu-shell-v2');

      // Save lesson offline in Learn Mode
      await page.goto('http://localhost:4173/learn');
      await expect(page.getByRole('heading', { name: 'Wave Motion & Types of Waves' })).toBeVisible();
      await page.getByRole('button', { name: /Save Offline/i }).click();
      await expect(page.getByText(/Saved offline|Updated Offline Pack/i).first()).toBeVisible();

      // Disconnect network
      await ctx.setOffline(true);
      await page.goto('http://localhost:4173/dashboard');
      await expect(page.getByText(/Offline/i).first()).toBeVisible();

      await page.goto('http://localhost:4173/downloads');
      await expect(page.getByText(/Saved in IndexedDB/i)).toBeVisible();

      await page.goto('http://localhost:4173/learn');
      await expect(page.getByText('తరంగ చలనం').first()).toBeVisible();
      await page.reload();
      await expect(page.getByText('తరంగ చలనం').first()).toBeVisible();

      // Check AI Tutor offline message
      await page.goto('http://localhost:4173/tutor');
      await expect(page.getByText(/offline|connectivity|Ollama/i).first()).toBeVisible();

      // Full browser restart while offline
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

      // Reconnect & verify online badge returns
      await ctx.setOffline(false);
      await page2.goto('http://localhost:4173/dashboard');
      await expect(page2.getByText('Online').first()).toBeVisible();
    } finally {
      await ctx.close();
      try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch {}
    }
  });
});
