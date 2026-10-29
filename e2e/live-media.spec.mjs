import { readFile } from 'node:fs/promises';
import { test, expect } from '@playwright/test';

// Opt-in: fixture contains short-lived tokens for an isolated, synthetic class.
// Keep the fixture outside Git. No test recording may contain its credentials.
test.use({ trace: 'off', video: 'off', screenshot: 'off' });
test('two isolated guests exchange real LiveKit video/audio and observe leaving', async ({ browser }) => {
  test.skip(!process.env.SCASED_LIVE_FIXTURE, 'Set SCASED_LIVE_FIXTURE to the private synthetic-class fixture');
  test.setTimeout(120_000);
  const fixture = JSON.parse(await readFile(process.env.SCASED_LIVE_FIXTURE, 'utf8'));
  const contexts = [];
  const pages = [];
  try {
    for (const guest of fixture.guests) {
      const context = await browser.newContext({ baseURL: 'http://127.0.0.1:5174' });
      contexts.push(context);
      await context.addInitScript(guest => sessionStorage.setItem('scased_guest_session', JSON.stringify(guest)), guest);
      await context.route('https://**.supabase.co/**', route => route.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
      const page = await context.newPage();
      pages.push(page);
      await page.goto(`/live/guest/${fixture.session_id}`);
      await page.getByRole('checkbox', { name: 'Join with camera on' }).check();
      await page.getByRole('checkbox', { name: 'Join with microphone on' }).check();
      await page.getByRole('button', { name: 'Join session', exact: true }).click();
      await expect(page.getByRole('button', { name: 'Leave session', exact: true })).toBeVisible({ timeout: 45_000 });
    }
    for (const page of pages) {
      await expect(page.getByRole('button', { name: 'Participants (2)', exact: true })).toBeVisible();
      // LiveKit mutes video-only elements, including remote video; use identity
      // metadata to distinguish the remote stream from the local preview.
      await expect.poll(() => page.locator('video[data-local="false"]').evaluateAll(elements => elements.some(video => video.videoWidth > 0 && video.currentTime > 0)), { timeout: 30_000 }).toBe(true);
      const enableAudio = page.getByRole('button', { name: 'Enable classroom audio' });
      if (await enableAudio.isVisible()) await enableAudio.click();
      await expect.poll(() => page.locator('audio').evaluateAll(elements => elements.some(audio => audio.srcObject?.getAudioTracks().some(track => track.readyState === 'live'))), { timeout: 30_000 }).toBe(true);
    }
    await pages[0].getByRole('button', { name: 'Leave session', exact: true }).click();
    await expect(pages[1].getByRole('button', { name: 'Participants (1)', exact: true })).toBeVisible({ timeout: 15_000 });
  } finally {
    await Promise.all(contexts.map(context => context.close()));
  }
});
