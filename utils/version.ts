/**
 * @file SpotCam's version number and the time it was last updated. The values are set at build time (vite.config.ts): the
 * version comes from package.json, and the time is the moment the build was made, stored in UTC.
 */

/** The version, e.g. "1.2.0". "dev" where the build values are not set (the unit tests). */
export const APP_VERSION: string = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : 'dev';

/** When this build was made, in UTC (ISO 8601, e.g. "2026-12-05T10:30:00.000Z"). */
export const BUILT_AT: string = typeof __BUILD_TIME__ !== 'undefined' ? __BUILD_TIME__ : new Date(0).toISOString();

/**
 * The time, written for the language and the time zone it is shown in, with the zone's name so nobody has to guess
 * whether it is their own time or UTC. With no zone given, the device's own time zone is used.
 */
export function formatUpdated(iso: string, lang: string, timeZone?: string): string {
  return new Intl.DateTimeFormat(lang, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZoneName: 'short',
    ...(timeZone ? { timeZone } : {}),
  }).format(new Date(iso));
}
