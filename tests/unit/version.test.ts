import { describe, expect, it } from 'vitest';
import { formatUpdated } from '../../utils/version';

describe('formatUpdated', () => {
  const iso = '2026-12-05T10:30:00.000Z';

  it('shows the time in UTC with the zone named, when UTC is asked for', () => {
    const shown = formatUpdated(iso, 'en', 'UTC');
    expect(shown).toContain('2026');
    expect(shown).toContain('10:30');
    expect(shown).toContain('UTC');
  });

  it('shows the same moment in another time zone, with that zone named', () => {
    const shown = formatUpdated(iso, 'en', 'Asia/Kolkata');
    expect(shown).toContain('04:00');
    expect(shown).toContain('GMT+5:30');
  });

  it('is written in the language it is shown in', () => {
    expect(formatUpdated(iso, 'de', 'UTC')).toContain('2026');
    expect(formatUpdated(iso, 'de', 'UTC')).not.toBe(formatUpdated(iso, 'en', 'UTC'));
  });
});
