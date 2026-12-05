import { chromium, type Browser, type BrowserContext, type Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { skipChromeFirstRun } from './first-run';

const adb = (...args: string[]) => execFileSync('adb', args, { encoding: 'utf8' });

/** Runs a command on the device and returns its output, or a note if it fails. */
function onDevice(command: string): string {
  try {
    return adb('shell', command).trim();
  } catch (error) {
    return `(failed: ${(error as Error).message.split('\n')[0]})`;
  }
}

/** The DevTools socket Chrome opens on the device, named by us. Chrome reads its flags from a file when it starts. */
const SOCKET = 'spotcam_devtools';

/** Waits until Chrome's DevTools answers on the forwarded port. If it does not, says what the device shows. */
async function waitForDevtools(url: string, ms: number): Promise<void> {
  const until = Date.now() + ms;
  for (;;) {
    try {
      const res = await fetch(`${url}/json/version`);
      if (res.ok) return;
    } catch {
      // not up yet
    }
    if (Date.now() > until) {
      throw new Error(
        [
          `Chrome's DevTools did not answer at ${url} within ${ms} ms`,
          `chrome pid: ${onDevice('pidof com.android.chrome')}`,
          `sockets: ${onDevice(`cat /proc/net/unix | grep -i ${SOCKET} || echo none`)}`,
          `flags file: ${onDevice('cat /data/local/tmp/chrome-command-line')}`,
          `forwards: ${adb('forward', '--list').trim()}`,
        ].join('\n'),
      );
    }
    await new Promise(done => setTimeout(done, 1000));
  }
}

/**
 * Opens the app in Chrome on the Android device and connects to Chrome's DevTools (forwarded to port 9222 over ADB).
 * The app is reached at http://localhost:4173 on the device, which the workflow forwards with `adb reverse`.
 */
export async function connectChromeOnDevice(): Promise<{ browser: Browser; context: BrowserContext; page: Page }> {
  adb('shell', 'am', 'force-stop', 'com.android.chrome');
  // The same switches Playwright gives its own Chrome: no first-run screens, and a DevTools socket with a name we choose.
  adb('shell', `echo '_ --disable-fre --no-default-browser-check --remote-debugging-socket-name=${SOCKET}' > /data/local/tmp/chrome-command-line`);
  skipChromeFirstRun();
  adb('shell', 'am', 'start', '-a', 'android.intent.action.VIEW', '-d', 'http://localhost:4173/cam/', 'com.android.chrome');
  adb('forward', 'tcp:9222', `localabstract:${SOCKET}`);
  await waitForDevtools('http://localhost:9222', 90_000);
  const browser = await chromium.connectOverCDP('http://localhost:9222');
  const context = browser.contexts()[0];
  const page = context.pages()[0] ?? (await context.newPage());
  return { browser, context, page };
}
