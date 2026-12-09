/**
 * @file User settings kept on this device (browser localStorage). The cache radius, the map service and how long photos are kept are customisable.
 * Nothing here is sent anywhere. Reads and writes never throw: if storage is blocked, the defaults apply.
 */

import { DEFAULT_MAP_SERVICE, isMapService, type MapService } from './maps';
import { isValidTtl } from './photoExpiry';
import { isLanguage, type LanguageCode } from './i18n';
import { DEFAULT_INFO_DOCK, isInfoDock, type InfoDock } from './infoDock';

const STORAGE_KEY = 'spotcam-settings';

/** Addresses are reused within this many metres of where they were looked up (see utils/geocoder.ts). */
export const DEFAULT_CACHE_RADIUS_M = 50;
export const CACHE_RADIUS_MIN_M = 10;
export const CACHE_RADIUS_MAX_M = 500;

/** Where the stamp text goes on the picture: across the top (the default) or the bottom. */
export type StampPosition = 'top' | 'bottom';

/** Where the capture button goes in portrait when the date and place text is at the bottom: the top (the default), or an upright side column. */
export type CapturePortrait = 'top' | 'side';
export type CaptureLandscape = 'right' | 'left';

interface StoredSettings {
  /** Where the on-screen date and place band was last put (see utils/infoDock.ts). Missing means across the top. */
  infoDock?: InfoDock;
  /** Where the capture bar goes in portrait when the text is at the bottom. Missing means the top. */
  capturePortrait?: CapturePortrait;
  /** Where the capture bar sits in landscape. Missing means the right. */
  captureLandscape?: CaptureLandscape;
  /** false when the date and time are not written on the picture. Missing means they are. */
  stampTime?: boolean;
  /** false when the place (coordinates and address) is not written on the picture. Missing means it is. */
  stampPlace?: boolean;
  stampMap?: 'left' | 'off';
  /** Where the stamp text goes. Missing means the top. */
  stampPosition?: StampPosition;
  cacheRadiusM?: number;
  mapService?: MapService;
  /** How long photos stay in the gallery (ms). Missing means until they are deleted by hand. */
  photoTtlMs?: number;
  /** false when the person turned off the line about SpotCam at the end of shared messages. Missing means on. */
  shareSignature?: boolean;
  /** false when video recording was turned off. Missing means on. */
  videoEnabled?: boolean;
  /** false when videos are recorded without sound. Missing means with sound. */
  recordSound?: boolean;
  /** The longest video, in minutes. Missing means the default. */
  videoMaxMinutes?: number;
  /** The language the person chose in Settings. Missing means: follow the browser when that is clear, otherwise English. */
  language?: string;
}

/** How long a video may be, in minutes: the choices in Settings, and the default. */
export const VIDEO_MAX_MINUTES_OPTIONS = [1, 2, 5, 10, 15] as const;
export const DEFAULT_VIDEO_MAX_MINUTES = 5;

/** Fired on the window when a setting that other parts of the app react to has changed. */
export const SETTINGS_CHANGED_EVENT = 'spotcam:settings-changed';

const isValidRadius = (m: unknown): m is number =>
  typeof m === 'number' && Number.isInteger(m) && m >= CACHE_RADIUS_MIN_M && m <= CACHE_RADIUS_MAX_M;

function readStored(): StoredSettings {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? '{}');
    return parsed && typeof parsed === 'object' ? (parsed as StoredSettings) : {};
  } catch {
    return {};
  }
}

function writeStored(settings: StoredSettings) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Storage blocked or full: the setting simply won't survive a reload.
  }
}

/** The cache radius in use: the saved value if one was customised, otherwise the default. */
export function getCacheRadiusM(): number {
  const saved = readStored().cacheRadiusM;
  return isValidRadius(saved) ? saved : DEFAULT_CACHE_RADIUS_M;
}

/** True only when the user has saved a radius different from the default. */
export function isCacheRadiusCustomised(): boolean {
  return isValidRadius(readStored().cacheRadiusM);
}

/**
 * Saves a radius. Saving the default (or null) removes the customisation, so the default
 * keeps applying if the default is ever changed in code.
 */
export function setCacheRadiusM(metres: number | null) {
  const settings = readStored();
  if (metres === null || metres === DEFAULT_CACHE_RADIUS_M) {
    delete settings.cacheRadiusM;
  } else if (isValidRadius(metres)) {
    settings.cacheRadiusM = metres;
  } else {
    return;
  }
  writeStored(settings);
}

/** The map service used for the link in shared text: the saved choice, otherwise the default (Google Maps). */
export function getMapService(): MapService {
  const saved = readStored().mapService;
  return isMapService(saved) ? saved : DEFAULT_MAP_SERVICE;
}

/** Saves the map service. Choosing the default removes the stored value, so the default keeps applying. */
export function setMapService(service: MapService) {
  if (!isMapService(service)) return;
  const settings = readStored();
  if (service === DEFAULT_MAP_SERVICE) {
    delete settings.mapService;
  } else {
    settings.mapService = service;
  }
  writeStored(settings);
}

/** How long photos are kept in the gallery (ms), or null to keep them until they are deleted by hand (the default). */
export function getPhotoTtlMs(): number | null {
  const saved = readStored().photoTtlMs;
  return isValidTtl(saved) ? saved : null;
}

/** Saves how long photos are kept. null (keep until deleted) removes the stored value, so that default keeps applying. */
export function setPhotoTtlMs(ms: number | null) {
  if (ms !== null && !isValidTtl(ms)) return;
  const settings = readStored();
  if (ms === null) delete settings.photoTtlMs;
  else settings.photoTtlMs = ms;
  writeStored(settings);
  try {
    window.dispatchEvent(new Event(SETTINGS_CHANGED_EVENT));
  } catch {
    // No window (tests): nobody is listening anyway.
  }
}

/** Whether the line about SpotCam (what it is and the link) is added to the message when a photo is shared. On by default. */
export function getShareSignature(): boolean {
  return readStored().shareSignature !== false;
}

/** Turns the line on or off. Turning it on removes the stored value, so the default keeps applying. */
export function setShareSignature(on: boolean) {
  const settings = readStored();
  if (on) delete settings.shareSignature;
  else settings.shareSignature = false;
  writeStored(settings);
}

/** Where the stamp text goes on the picture. The top unless the person chose the bottom. */
export function getStampPosition(): StampPosition {
  return getInfoDock().startsWith('bottom') ? 'bottom' : 'top';
}

/** Saves the position by putting the on-screen band across the top or the bottom: the picture follows where the band is. */
export function setStampPosition(position: StampPosition) {
  setInfoDock(position === 'bottom' ? 'bottom' : 'top');
}

/** Where the capture bar goes in portrait when the text is at the bottom: the top (the default) or a side column. */
export function getCapturePortrait(): CapturePortrait {
  return readStored().capturePortrait === 'side' ? 'side' : 'top';
}

export function setCapturePortrait(position: CapturePortrait) {
  const settings = readStored();
  if (position === 'top') delete settings.capturePortrait;
  else settings.capturePortrait = position;
  writeStored(settings);
}

/** Where the capture bar sits in landscape: the right (the default) or the left. */
export function getCaptureLandscape(): CaptureLandscape {
  return readStored().captureLandscape === 'left' ? 'left' : 'right';
}

export function setCaptureLandscape(position: CaptureLandscape) {
  const settings = readStored();
  if (position === 'right') delete settings.captureLandscape;
  else settings.captureLandscape = position;
  writeStored(settings);
}

/** Whether the date and time are written on pictures and videos. On by default. */
export function getStampTime(): boolean {
  return readStored().stampTime !== false;
}

export function setStampTime(on: boolean) {
  const settings = readStored();
  if (on) delete settings.stampTime;
  else settings.stampTime = false;
  writeStored(settings);
}

/** Whether the place is written on pictures and videos. On by default. The share message always has both. */
export function getStampPlace(): boolean {
  return readStored().stampPlace !== false;
}

export function setStampPlace(on: boolean) {
  const settings = readStored();
  if (on) delete settings.stampPlace;
  else settings.stampPlace = false;
  writeStored(settings);
}

/** Where the small map of the place goes in the stamp band: at the right end (the default, text on the left), the left end, or off. */
export type StampMapSide = 'right' | 'left' | 'off';

export const STAMP_MAP_SIDES: readonly StampMapSide[] = ['right', 'left', 'off'];

export function getStampMap(): StampMapSide {
  const stored = readStored().stampMap;
  return stored === 'left' || stored === 'off' ? stored : 'right';
}

export function setStampMap(side: StampMapSide) {
  const settings = readStored();
  if (side === 'right') delete settings.stampMap;
  else settings.stampMap = side;
  writeStored(settings);
}

/** Where the on-screen info band sits. Across the top unless the person moved it. */
export function getInfoDock(): InfoDock {
  const stored = readStored();
  if (isInfoDock(stored.infoDock)) return stored.infoDock;
  // Chosen before the band could be moved: the bottom stamp position of the earlier setting still applies.
  return stored.stampPosition === 'bottom' ? 'bottom' : DEFAULT_INFO_DOCK;
}

/** Saves where the band was put. Across the top is the default, so it removes the stored value. */
export function setInfoDock(dock: InfoDock) {
  const settings = readStored();
  delete settings.stampPosition; // the band's place is the one source now; the earlier separate choice is dropped
  if (dock === DEFAULT_INFO_DOCK) delete settings.infoDock;
  else settings.infoDock = dock;
  writeStored(settings);
}

/** Whether the camera offers video next to photos. On by default. */
export function getVideoEnabled(): boolean {
  return readStored().videoEnabled !== false;
}

/** Turns video on or off. Turning it on removes the stored value, so the default keeps applying. */
export function setVideoEnabled(on: boolean) {
  const settings = readStored();
  if (on) delete settings.videoEnabled;
  else settings.videoEnabled = false;
  writeStored(settings);
}

/** Whether videos are recorded with the microphone. On by default. */
export function getRecordSound(): boolean {
  return readStored().recordSound !== false;
}

/** Turns sound on or off. Turning it on removes the stored value, so the default keeps applying. */
export function setRecordSound(on: boolean) {
  const settings = readStored();
  if (on) delete settings.recordSound;
  else settings.recordSound = false;
  writeStored(settings);
}

const isValidVideoMinutes = (m: unknown): m is number => (VIDEO_MAX_MINUTES_OPTIONS as readonly unknown[]).includes(m);

/** The longest a video may be, in minutes: the saved choice, otherwise 5. */
export function getVideoMaxMinutes(): number {
  const saved = readStored().videoMaxMinutes;
  return isValidVideoMinutes(saved) ? saved : DEFAULT_VIDEO_MAX_MINUTES;
}

/** Saves the longest video. Choosing the default removes the stored value, so the default keeps applying. */
export function setVideoMaxMinutes(minutes: number) {
  if (!isValidVideoMinutes(minutes)) return;
  const settings = readStored();
  if (minutes === DEFAULT_VIDEO_MAX_MINUTES) delete settings.videoMaxMinutes;
  else settings.videoMaxMinutes = minutes;
  writeStored(settings);
}

/** The language the person chose, or null when they have not (then the browser's preference decides, see utils/i18n.ts). */
export function getLanguage(): LanguageCode | null {
  const saved = readStored().language;
  return isLanguage(saved) ? saved : null;
}

/** Puts every setting back to the defaults, the language included. Photos and videos are stored separately and are not touched. */
export function resetSettings() {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Storage blocked: nothing was saved, so there is nothing to reset.
  }
  window.dispatchEvent(new Event(SETTINGS_CHANGED_EVENT));
}

/** Saves the chosen language. */
export function setLanguage(code: LanguageCode) {
  if (!isLanguage(code)) return;
  const settings = readStored();
  settings.language = code;
  writeStored(settings);
}
