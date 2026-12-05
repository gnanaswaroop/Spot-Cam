import { execFileSync } from 'node:child_process';

/** Buttons on Chrome's first-run screens that move the device past them, in English. */
const SKIP_LABELS = ['Use without an account', 'No thanks', 'Accept & continue', 'Accept and continue', 'Got it', 'Next', 'Done'];

const adb = (...args: string[]) => execFileSync('adb', args, { encoding: 'utf8' });

/**
 * A new Chrome shows a welcome screen the first time, which blocks the automation until someone taps through it.
 * This opens Chrome, taps through the screens it knows about (reading the screen with uiautomator), and closes it again.
 */
export function skipChromeFirstRun(): void {
  adb('shell', 'am', 'start', '-a', 'android.intent.action.VIEW', '-d', 'about:blank', 'com.android.chrome');
  for (let round = 0; round < 8; round++) {
    execFileSync('sleep', ['3']);
    // The screen is sometimes busy (animating) when read: then try again on the next round.
    let dump = '';
    try {
      adb('shell', 'uiautomator', 'dump', '/sdcard/ui.xml');
      dump = adb('shell', 'cat', '/sdcard/ui.xml');
    } catch {
      continue;
    }
    const hit = SKIP_LABELS.map(label => ({ label, m: dump.match(new RegExp(`text="${label.replace(/[&]/g, '&amp;')}"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"`)) }))
      .find(h => h.m);
    if (!hit?.m) break;
    const [, x1, y1, x2, y2] = hit.m.map(Number);
    adb('shell', 'input', 'tap', String(Math.round((x1 + x2) / 2)), String(Math.round((y1 + y2) / 2)));
  }
  adb('shell', 'am', 'force-stop', 'com.android.chrome');
}
