import { chromium } from 'playwright';

const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });

// Register & login
await page.goto('http://localhost:5173/register');
await page.waitForLoadState('networkidle');
const e = 'q' + Date.now() + '@example.com';
await page.locator('input[placeholder="Alex Chen"]').fill('Demo User');
await page.locator('input[type="email"]').fill(e);
await page.locator('input[placeholder="At least 6 characters"]').fill('Demo1234!');
await page.locator('input[placeholder="Repeat your password"]').fill('Demo1234!');
await page.locator('button[type="submit"]').click();
await page.waitForTimeout(12000);

for (const [route, file] of [
  ['/timetable', 'screenshots/new_timetable.png'],
  ['/', 'screenshots/new_dashboard.png'],
  ['/degree-progress', 'screenshots/new_grade_calc.png'],
]) {
  await page.goto('http://localhost:5173' + route);
  await page.waitForTimeout(3000);
  await page.screenshot({ path: file });
  const inner = (await page.evaluate(() => document.body.innerText))?.slice(0, 120);
  console.log(route + ':', inner?.replace(/\n/g, ' '));
}

await browser.close();
