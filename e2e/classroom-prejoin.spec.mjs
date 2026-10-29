import { test, expect } from '@playwright/test';

const sessionId = '11111111-1111-4111-8111-111111111111';
test.beforeEach(async ({ page }) => {
  // Browser tests never send learner data or requests to a real backend.
  await page.route('https://**.supabase.co/**', route => route.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
  await page.addInitScript(({ sessionId }) => {
    sessionStorage.setItem('scased_guest_session', JSON.stringify({
      token: 'test-only-token', room_name: `scased-${sessionId}`, room_id: sessionId,
      role: 'student', livekit_url: 'wss://test.invalid', session_id: sessionId,
      session_name: 'Browser test classroom', matched_student: null, attendance_status: 'pending_review',
    }));
    window.previewStreams = [];
    const getUserMedia = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = async constraints => {
      const stream = await getUserMedia(constraints);
      window.previewStreams.push(stream);
      return stream;
    };
  }, { sessionId });
});

test('guests reach pre-join without an account and devices stay off initially', async ({ page }) => {
  await page.goto(`/live/guest/${sessionId}`);
  await expect(page.getByRole('heading', { name: 'Browser test classroom' })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: 'Join with camera on' })).not.toBeChecked();
  await expect(page.getByRole('checkbox', { name: 'Join with microphone on' })).not.toBeChecked();
  expect(await page.evaluate(() => window.previewStreams.length)).toBe(0);
  await expect(page.getByRole('button', { name: 'Join session', exact: true })).toBeEnabled();
});

test('preview captures video only and stop releases the camera', async ({ page }) => {
  await page.goto(`/live/guest/${sessionId}`);
  await page.getByRole('button', { name: 'Preview camera' }).click();
  await expect.poll(() => page.evaluate(() => window.previewStreams.some(stream => stream.getVideoTracks().some(track => track.readyState === 'live')))).toBe(true);
  expect(await page.evaluate(() => window.previewStreams.every(stream => stream.getAudioTracks().length === 0))).toBe(true);
  await expect(page.getByRole('checkbox', { name: 'Join with microphone on' })).not.toBeChecked();
  await page.getByRole('button', { name: 'Stop preview' }).click();
  await expect.poll(() => page.evaluate(() => window.previewStreams.every(stream => stream.getTracks().every(track => track.readyState === 'ended')))).toBe(true);
});

test('leaving the pre-join route releases preview tracks', async ({ page }) => {
  await page.goto(`/live/guest/${sessionId}`);
  await page.getByRole('button', { name: 'Preview camera' }).click();
  await expect.poll(() => page.evaluate(() => window.previewStreams.some(stream => stream.getVideoTracks().some(track => track.readyState === 'live')))).toBe(true);
  // SPA navigation retains the JS context so cleanup can be inspected.
  await page.evaluate(() => { history.pushState({}, '', '/auth'); dispatchEvent(new PopStateEvent('popstate')); });
  await expect.poll(() => page.evaluate(() => window.previewStreams.every(stream => stream.getTracks().every(track => track.readyState === 'ended')))).toBe(true);
});

test('denied camera permission leaves receive-only joining available', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => { throw new DOMException('Permission denied', 'NotAllowedError'); };
  });
  await page.goto(`/live/guest/${sessionId}`);
  await page.getByRole('button', { name: 'Preview camera' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Camera preview is unavailable' })).toBeVisible();
  await page.getByRole('checkbox', { name: 'Join with camera on' }).uncheck();
  await expect(page.getByRole('button', { name: 'Join session', exact: true })).toBeEnabled();
});
