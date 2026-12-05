import { chromium, type Browser, type BrowserContext, type Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';

/**
 * Connects to Chrome running on the Android device, through its DevTools socket (forwarded to port 9222 over ADB).
 * Chrome must already be open on the device (the workflow opens it).
 */
export async function connectChromeOnDevice(): Promise<{ browser: Browser; context: BrowserContext; page: Page }> {
  execFileSync('adb', ['forward', 'tcp:9222', 'localabstract:chrome_devtools_remote']);
  const browser = await chromium.connectOverCDP('http://localhost:9222');
  const context = browser.contexts()[0];
  const page = context.pages()[0] ?? (await context.newPage());
  return { browser, context, page };
}
