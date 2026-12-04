/**
 * @file This component displays the gallery of captured photos, allowing users
 * to view, share, and delete them.
 */

import React, { useEffect, useRef, useState } from 'react';
import { GalleryPhoto } from '../types';
import { useHistoryOverlay, hasOverlayEntry } from '../hooks/useHistoryOverlay';
import { useDialogFocus } from '../hooks/useDialogFocus';
import { useSwipe } from '../hooks/useSwipe';
import { useZoom } from '../hooks/useZoom';
import { MAX_ZOOM } from '../utils/zoom';
import { SLIDE_MS, prefersReducedMotion, useSlide } from '../hooks/useSlide';
import { dataURLtoFile, downloadFile, formatDateTime } from '../utils/helpers';
import { readFull, readVideo } from '../utils/photoStore';
import { formatDuration, videoExtension } from '../utils/video';
import { useLongPress } from '../hooks/useLongPress';
import { dayLabel, type DayLabel } from '../utils/dateLabels';
import { translate, useT } from '../utils/i18n';
import { PHOTO_TTL_OPTIONS } from '../utils/photoExpiry';
import { shareSignature, shareText } from '../utils/maps';
import { SHARE_TITLE } from '../utils/shareSite';
import { getMapService, getPhotoTtlMs, getShareSignature } from '../utils/settings';
import { estimateFreeBytes, formatBytes, isLowOnSpace } from '../utils/storageUsage';
import { ShareIcon, DeleteIcon, DownloadIcon, CloseIcon, GalleryIcon, ChevronLeftIcon, ChevronRightIcon } from './icons';
import { AppHeader } from './AppHeader';

/** Props for the GalleryView component. */
interface GalleryViewProps {
  /** An array of captured photo objects. */
  photos: GalleryPhoto[];
  /** Callback function to delete a photo by its ID. */
  onDelete: (id: string) => void;
  /** Callback function to delete several photos at once. */
  onDeleteMany: (ids: string[]) => void;
  /** Callback function to switch to the camera view. */
  onSwitchView: () => void;
}

/** "14/11/2026, 18:42:10 at Champ de Mars, Paris": the text a screen reader needs, since the stamp is drawn into the pixels. */
const photoDescription = (photo: GalleryPhoto) => {
  const where = photo.location?.address ?? (photo.location ? `${photo.location.latitude.toFixed(5)}, ${photo.location.longitude.toFixed(5)}` : '');
  return where ? translate('viewer.takenAt', { when: formatDateTime(photo.timestamp), where }) : formatDateTime(photo.timestamp);
};

/** Day and month names follow the chosen language (English keeps the device's own style); "Today" and friends are translated. */
const dayLocale = (lang: string) => (lang === 'en' ? undefined : lang);
const localDay = (day: DayLabel): DayLabel => (day.relative ? { ...day, label: translate(`gallery.${day.relative}` as const) } : day);

/**
 * A modal component to display a selected photo in full view with actions.
 */
/** The full-size photo, with the small copy showing until it has been read from storage. */
const FullPhoto = ({ photo, alt }: { photo: GalleryPhoto; alt: string }) => {
    const [full, setFull] = useState<string | undefined>(undefined);
    useEffect(() => {
        let cancelled = false;
        setFull(undefined);
        readFull(photo.id).then(url => !cancelled && setFull(url));
        return () => {
            cancelled = true;
        };
    }, [photo.id]);
    return <img src={full ?? photo.thumbUrl} alt={alt} draggable={false} className="max-h-full max-w-full rounded-lg object-contain shadow-2xl" />;
};

/** A saved video, played from storage. The small copy shows until the recording has been read. */
const VideoPlayer = ({ photo, alt }: { photo: GalleryPhoto; alt: string }) => {
    const [url, setUrl] = useState<string | undefined>(undefined);
    const player = useRef<HTMLVideoElement>(null);
    const pressedAt = useRef(0);
    useEffect(() => {
        let cancelled = false;
        let made: string | undefined;
        setUrl(undefined);
        readVideo(photo.id).then(blob => {
            if (cancelled || !blob) return;
            made = URL.createObjectURL(blob);
            setUrl(made);
        });
        return () => {
            cancelled = true;
            if (made) URL.revokeObjectURL(made);
        };
    }, [photo.id]);
    if (!url) return <img src={photo.thumbUrl} alt={alt} draggable={false} className="max-h-full max-w-full rounded-lg object-contain shadow-2xl" />;
    // The player's own controls swallow presses (Firefox never reports them to the page), so a clear layer sits over the picture
    // and the swipe starts there; the strip of controls along the bottom stays uncovered. A tap on the layer plays or pauses.
    const toggle = (e: React.MouseEvent) => {
        if (Math.abs(e.clientX - pressedAt.current) > 10) return; // the end of a swipe, not a tap
        const video = player.current;
        if (video) void (video.paused ? video.play() : video.pause());
    };
    return (
        <div className="relative h-full w-full">
            <video ref={player} src={url} poster={photo.thumbUrl} controls playsInline aria-label={alt} className="h-full w-full rounded-lg object-contain shadow-2xl" />
            <div data-testid="video-swipe-layer" onPointerDown={e => (pressedAt.current = e.clientX)} onClick={toggle} className="absolute inset-x-0 top-0 bottom-14 touch-pan-y" />
        </div>
    );
};

const PhotoModal = ({ photo, before, after, position, total, onPrevious, onNext, onClose, onDelete, onShare, onDownload }: { photo: GalleryPhoto, before?: GalleryPhoto, after?: GalleryPhoto, position: number, total: number, onPrevious?: () => void, onNext?: () => void, onClose: () => void, onDelete: (id: string) => void, onShare: (photo: GalleryPhoto) => void, onDownload: (photo: GalleryPhoto) => void }) => {
    // Layout is a flex column sized to the *visible* viewport: the image takes whatever space is left,
    // while the details and the Share/Delete buttons are pinned and can never be pushed off-screen.
    const ref = useDialogFocus<HTMLDivElement>(onClose);
    const { t, lang } = useT();
    // The photos before and after this one sit beside it, so they glide in as the finger moves.
    const { go, settling, instant } = useSlide({ onNext, onPrevious });
    // A zoomed photo is panned, not swiped away: the swipe is off until it is back at 1x.
    const zoom = useZoom();
    const { zoomIn, zoomOut, reset: resetZoom } = zoom;
    const zoomed = zoom.view.scale > 1;
    const { handlers, offset, dragging } = useSwipe({ onNext: onNext && (() => go('next')), onPrevious: onPrevious && (() => go('previous')), enabled: !zoomed });
    const day = localDay(dayLabel(photo.timestamp, undefined, dayLocale(lang)));
    const noun = photo.kind === 'video' ? 'video' : 'photo';
    const glide = !dragging && !instant && !prefersReducedMotion();
    const strip = settling === 'next' ? 'translateX(-200%)' : settling === 'previous' ? 'translateX(0%)' : `translateX(calc(-100% + ${offset}px))`;

    // Each photo opens at 1x.
    useEffect(() => {
        resetZoom();
    }, [photo.id, resetZoom]);

    // Left and right arrow keys move between photos (a keyboard or a tablet with one). +, - and 0 zoom in, out and reset.
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === '+' || e.key === '=') zoomIn();
            else if (e.key === '-') zoomOut();
            else if (e.key === '0') resetZoom();
            else if (zoomed) return;
            else if (e.key === 'ArrowRight') go('next');
            else if (e.key === 'ArrowLeft') go('previous');
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [go, zoomed, zoomIn, zoomOut, resetZoom]);

    /** One photo's place in the strip. The neighbours are only for looking at while sliding. */
    const slot = (shown: GalleryPhoto | undefined, current: boolean) => {
        const media = shown && (shown.kind === 'video' && current
            ? <VideoPlayer photo={shown} alt={t('viewer.alt.video', { when: photoDescription(shown) })} />
            : shown.kind === 'video'
                ? <img src={shown.thumbUrl} alt="" draggable={false} className="max-h-full max-w-full rounded-lg object-contain shadow-2xl" />
                : <FullPhoto photo={shown} alt={current ? t('viewer.alt.photo', { when: photoDescription(shown) }) : ''} />);
        return (
            <div className="flex h-full w-full shrink-0 items-center justify-center" aria-hidden={current ? undefined : true}>
                {current
                    ? <div
                        ref={zoom.paneRef}
                        className="flex h-full w-full items-center justify-center"
                        style={{ transform: `translate(${zoom.view.x}px, ${zoom.view.y}px) scale(${zoom.view.scale})`, touchAction: 'none' }}
                    >{media}</div>
                    : media}
            </div>
        );
    };

    return (
        <div ref={ref} tabIndex={-1} className="app-h fixed inset-x-0 top-0 z-40 flex flex-col items-center bg-black/90 px-4 pt-14 pb-[max(1rem,env(safe-area-inset-bottom))] animate-fade-in focus:outline-none" role="dialog" aria-modal="true" aria-label={t(noun === 'video' ? 'viewer.dialog.video' : 'viewer.dialog.photo')}>
            {/* Close Button */}
            <button onClick={onClose} className="absolute top-3 right-4 flex h-11 w-11 items-center justify-center rounded-full bg-gray-800 text-white hover:bg-gray-700" aria-label={t(noun === 'video' ? 'viewer.close.video' : 'viewer.close.photo')}>
                <CloseIcon className="w-6 h-6" />
            </button>
            {/* Which photo this is, out of how many */}
            {total > 1 && (
                <p className="absolute left-4 top-3 flex h-11 items-center rounded-full bg-gray-800 px-4 text-sm text-gray-200" aria-live="polite">
                    <span className="sr-only">{t(noun === 'video' ? 'viewer.position.video' : 'viewer.position.photo', { position, total })}</span>
                    <span aria-hidden="true">{position} / {total}</span>
                </p>
            )}
            {/* Zoom: pinch, scroll wheel, or these buttons; + - and 0 keys do the same */}
            <div className="absolute left-1/2 top-3 flex h-11 -translate-x-1/2 items-center rounded-full bg-gray-800 text-white">
                <button type="button" onClick={zoomOut} disabled={zoom.view.scale <= 1} className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-gray-700 disabled:opacity-40 disabled:hover:bg-transparent" aria-label={t('viewer.zoomOut')}>
                    <span aria-hidden="true" className="text-xl leading-none">−</span>
                </button>
                <button type="button" onClick={resetZoom} disabled={!zoomed} className="min-w-14 px-1 text-sm tabular-nums disabled:opacity-60">
                    {Math.round(zoom.view.scale * 100)}%<span className="sr-only"> {t('viewer.zoomReset')}</span>
                </button>
                <button type="button" onClick={zoomIn} disabled={zoom.view.scale >= MAX_ZOOM} className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-gray-700 disabled:opacity-40 disabled:hover:bg-transparent" aria-label={t('viewer.zoomIn')}>
                    <span aria-hidden="true" className="text-xl leading-none">+</span>
                </button>
            </div>
            {/* Image Container: fills the remaining height. Swipe sideways for the next or previous photo, or pinch and drag to zoom. */}
            <div
                className="relative min-h-0 w-full max-w-4xl flex-1 touch-pan-y select-none overflow-hidden"
                onPointerDown={e => { zoom.handlers.onPointerDown(e); handlers.onPointerDown(e); }}
                onPointerMove={e => { zoom.handlers.onPointerMove(e); handlers.onPointerMove(e); }}
                onPointerUp={e => { zoom.handlers.onPointerUp(e); handlers.onPointerUp(e); }}
                onPointerCancel={e => { zoom.handlers.onPointerCancel(e); handlers.onPointerCancel(); }}
            >
                <div
                    className="flex h-full w-full will-change-transform"
                    style={{ transform: strip, transition: glide ? `transform ${SLIDE_MS}ms cubic-bezier(0.22, 1, 0.36, 1)` : 'none' }}
                >
                    {slot(before, false)}
                    {slot(photo, true)}
                    {slot(after, false)}
                </div>
                {onPrevious && !zoomed && (
                    <button onClick={() => go('previous')} className="absolute left-0 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-gray-900/70 text-white hover:bg-gray-700" aria-label={t(before?.kind === 'video' ? 'viewer.previous.video' : 'viewer.previous.photo')}>
                        <ChevronLeftIcon className="h-6 w-6" />
                    </button>
                )}
                {onNext && !zoomed && (
                    <button onClick={() => go('next')} className="absolute right-0 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-gray-900/70 text-white hover:bg-gray-700" aria-label={t(after?.kind === 'video' ? 'viewer.next.video' : 'viewer.next.photo')}>
                        <ChevronRightIcon className="h-6 w-6" />
                    </button>
                )}
            </div>
            {/* Photo Metadata (location lines are hidden on very short screens, e.g. landscape phones) */}
            <div className="mt-3 max-w-xl shrink-0 text-center text-sm text-gray-300">
                <p className="font-semibold text-white">
                    {day.label}
                    {day.label !== day.date && <span className="font-normal text-gray-400"> · {day.date}</span>}
                </p>
                <p>{formatDateTime(photo.timestamp)}</p>
                {photo.location && (
                    <div className="[@media(max-height:480px)]:hidden">
                        <p>Lat: {photo.location.latitude.toFixed(5)}, Lon: {photo.location.longitude.toFixed(5)}</p>
                        {photo.location.address && <p className="mt-1 text-gray-400">{photo.location.address}</p>}
                    </div>
                )}
            </div>
            {/* Action Buttons: always visible */}
            <div className="mt-4 flex shrink-0 items-center space-x-8">
                <button onClick={() => onShare(photo)} className="flex min-h-11 min-w-11 flex-col items-center text-white hover:text-blue-400 transition-colors" aria-label={t(noun === 'video' ? 'viewer.share.video' : 'viewer.share.photo')}>
                    <ShareIcon className="w-8 h-8" />
                    <span className="text-xs mt-1">{t('viewer.shareLabel')}</span>
                </button>
                <button onClick={() => onDownload(photo)} className="flex min-h-11 min-w-11 flex-col items-center text-white hover:text-blue-400 transition-colors" aria-label={t(noun === 'video' ? 'viewer.download.video' : 'viewer.download.photo')}>
                    <DownloadIcon className="w-8 h-8" />
                    <span className="text-xs mt-1">{t('viewer.downloadLabel')}</span>
                </button>
                <button onClick={() => onDelete(photo.id)} className="flex min-h-11 min-w-11 flex-col items-center text-white hover:text-red-400 transition-colors" aria-label={t(noun === 'video' ? 'viewer.delete.video' : 'viewer.delete.photo')}>
                    <DeleteIcon className="w-8 h-8" />
                    <span className="text-xs mt-1">{t('viewer.deleteLabel')}</span>
                </button>
            </div>
        </div>
    );
};

/**
 * A modal dialog to confirm a destructive action, such as deleting a photo.
 */
const ConfirmationDialog = ({ count = 1, noun = 'photo', onConfirm, onCancel }: { count?: number; noun?: 'photo' | 'video' | 'item'; onConfirm: () => void; onCancel: () => void; }) => {
    const ref = useDialogFocus<HTMLDivElement>(onCancel);
    const { t, tn } = useT();
    return (
        <div ref={ref} tabIndex={-1} className="focus:outline-none app-h fixed inset-x-0 top-0 bg-black bg-opacity-70 flex items-center justify-center z-50 backdrop-blur-sm animate-fade-in" aria-modal="true" role="dialog" aria-labelledby="dialog-title" aria-describedby="dialog-description">
            <div className="bg-gray-800 rounded-lg p-6 max-w-sm w-full mx-4 shadow-2xl border border-gray-700">
                <h3 className="text-white text-lg font-semibold mb-4" id="dialog-title">{t('confirm.title')}</h3>
                <p className="text-gray-300 mb-6" id="dialog-description">{count === 1 ? t(`confirm.${noun}`) : tn(`confirm.${noun}s`, count)}</p>
                <div className="flex justify-end space-x-4">
                    <button 
                        onClick={onCancel} 
                        className="px-4 py-2 rounded-md bg-gray-600 text-white hover:bg-gray-500 focus:outline-none focus:ring-2 focus:ring-gray-400 transition-colors"
                    >
                        {t('common.cancel')}
                    </button>
                    <button 
                        onClick={onConfirm} 
                        className="px-4 py-2 rounded-md bg-red-600 text-white hover:bg-red-500 focus:outline-none focus:ring-2 focus:ring-red-400 transition-colors"
                    >
                        {t('common.delete')}
                    </button>
                </div>
            </div>
        </div>
    );
};

/**
 * The main component for the gallery interface.
 */
export const GalleryView: React.FC<GalleryViewProps> = ({ photos, onDelete, onDeleteMany, onSwitchView }) => {
  const { t, tn, lang } = useT();
  // Both layers own a history entry, so the Back gesture closes the top one instead of leaving the page.
  const [selectedPhoto, openPhoto, closePhoto, showPhoto] = useHistoryOverlay<GalleryPhoto>('photoViewer');
  const [photoIdToDelete, openDeleteConfirm, closeDeleteConfirm] = useHistoryOverlay<string>('deleteConfirm');
  const [idsToDelete, openDeleteMany, closeDeleteMany] = useHistoryOverlay<string[]>('deleteManyConfirm');
  // How much room the photos take, and what the browser still has (an estimate; null when it cannot say).
  const [freeBytes, setFreeBytes] = useState<number | null>(null);
  useEffect(() => {
    let cancelled = false;
    estimateFreeBytes().then(free => !cancelled && setFreeBytes(free));
    return () => {
      cancelled = true;
    };
  }, [photos.length]);
  // Which kind of item the gallery lists: everything by default.
  const [filter, setFilter] = useState<'all' | 'photo' | 'video'>('all');
  // Holding a photo starts selecting with that photo ticked.
  const longPress = useLongPress((id: string) => setSelection(new Set([id])));
  // Multi-select: `null` means normal browsing, a set means selecting.
  const [selection, setSelection] = useState<Set<string> | null>(null);

  /**
   * Handles sharing a photo using the Web Share API.
   * @param {GalleryPhoto} photo The photo to be shared.
   */
  const handleShare = async (photo: GalleryPhoto) => {
    // Convert the data URL to a File object, which is required by the Web Share API for files.
    const file = await photoFile(photo);
    if (!file) return alert(translate(photo.kind === 'video' ? 'share.errorRead.video' : 'share.errorRead.photo'));
    
    // Check if the browser supports sharing files.
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({
          files: [file],
          title: translate(photo.kind === 'video' ? 'share.title.video' : 'share.title.photo'),
          text: shareText(photo, getMapService(), getShareSignature() ? shareSignature(window.location.origin) : null),
        });
      } catch (error) {
        // Closing the share sheet without sharing is not an error: say nothing. Anything else is, so name what was being shared.
        if (error instanceof DOMException && error.name === 'AbortError') return;
        console.error('Error sharing:', error);
        alert(translate(photo.kind === 'video' ? 'share.error.video' : 'share.error.photo'));
      }
    } else {
      // Fallback for browsers that do not support the Web Share API.
      alert(translate('share.unsupported'));
    }
  };
  
  /** The full-size photo, or the video, as a file read from storage (null if it is missing). */
  const photoFile = async (photo: GalleryPhoto) => {
    if (photo.kind === 'video') {
      const blob = await readVideo(photo.id);
      const type = photo.mimeType ?? blob?.type ?? 'video/webm';
      return blob ? new File([blob], `SpotCam_${photo.id}.${videoExtension(type)}`, { type }) : null;
    }
    const dataUrl = await readFull(photo.id);
    return dataUrl ? dataURLtoFile(dataUrl, `SpotCam_${photo.id}.jpg`) : null;
  };

  /** Saves a photo to the device's downloads. */
  const handleDownload = async (photo: GalleryPhoto) => {
    const file = await photoFile(photo);
    if (file) downloadFile(file);
    else alert(translate(photo.kind === 'video' ? 'share.errorRead.video' : 'share.errorRead.photo'));
  };

  /** Downloads every selected photo, one after another (browsers ignore downloads that arrive all in the same instant). */
  const handleDownloadSelected = async () => {
    for (const id of selectedIds) {
      const photo = photos.find(p => p.id === id);
      if (photo) await handleDownload(photo);
      await new Promise(done => setTimeout(done, 350));
    }
  };

  /** Shares every selected photo and video in one share window, as several files (where the system can share that many). */
  const handleShareSelected = async () => {
    const files: File[] = [];
    for (const id of selectedIds) {
      const photo = photos.find(p => p.id === id);
      if (!photo) continue;
      const file = await photoFile(photo);
      if (!file) return alert(translate(photo.kind === 'video' ? 'share.errorRead.video' : 'share.errorRead.photo'));
      files.push(file);
    }
    if (files.length === 0) return;
    if (!navigator.canShare || !navigator.canShare({ files })) return alert(translate('share.unsupported'));
    try {
      // No text: each item's own message would name only one place and time, and the files speak for themselves.
      await navigator.share({ files, title: SHARE_TITLE });
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      console.error('Error sharing:', error);
      alert(translate('share.error.photo'));
    }
  };

  /** Sets the ID of the photo to be deleted, triggering the confirmation dialog. */
  const requestDelete = (id: string) => {
    openDeleteConfirm(id);
  };
  
  /** Confirms and executes the deletion of a photo. */
  const handleConfirmDelete = () => {
    if (photoIdToDelete) {
      onDelete(photoIdToDelete);
      // Close the confirm dialog and the viewer together: both history entries go in one step.
      if (hasOverlayEntry('deleteConfirm') && hasOverlayEntry('photoViewer')) {
        window.history.go(-2);
      } else {
        closeDeleteConfirm();
        closePhoto();
      }
    }
  };

  /** Deletes the selected photos and leaves select mode. */
  const handleConfirmDeleteMany = () => {
    if (idsToDelete) onDeleteMany(idsToDelete);
    closeDeleteMany();
    setSelection(null);
  };

  const toggleSelected = (id: string) => setSelection(prev => {
    const next = new Set(prev);
    if (!next.delete(id)) next.add(id);
    return next;
  });

  /** Cancels the deletion process. */
  const handleCancelDelete = () => {
    closeDeleteConfirm();
  };

  // Create a sorted copy of the photos array to display the newest ones first.
  const sortedPhotos = [...photos].sort((a, b) => b.timestamp - a.timestamp);

  // What the filter lets through, and how much of the space each kind uses.
  const listed = sortedPhotos.filter(p => filter === 'all' || (filter === 'video') === (p.kind === 'video'));
  const videos = photos.filter(p => p.kind === 'video');
  const stills = photos.filter(p => p.kind !== 'video');
  const sizeOf = (items: GalleryPhoto[]) => items.reduce((sum, p) => sum + p.bytes, 0);
  /** "photos", "videos" or "items" for the ones with these ids, for the deletion question. */
  const nounFor = (ids: string[]): 'photo' | 'video' | 'item' => {
    const kinds = new Set(ids.map(id => (photos.find(p => p.id === id)?.kind === 'video' ? 'video' : 'photo')));
    return kinds.size === 1 ? (kinds.has('video') ? 'video' : 'photo') : 'item';
  };

  // The same photos in groups by calendar day ("Today", "Yesterday", ...), still newest first.
  const now = Date.now();
  const days: { key: string; label: string; date: string; photos: GalleryPhoto[] }[] = [];
  for (const photo of listed) {
    const day = localDay(dayLabel(photo.timestamp, now, dayLocale(lang)));
    const last = days[days.length - 1];
    if (last && last.key === day.key) last.photos.push(photo);
    else days.push({ ...day, photos: [photo] });
  }

  // Where the open photo sits in that order, for the swipe and the arrows.
  const viewedIndex = selectedPhoto ? listed.findIndex(p => p.id === selectedPhoto.id) : -1;
  // If the photo being looked at expires (see "Keep photos for" in Settings), close the viewer instead of showing a deleted photo.
  // (While a delete is being confirmed, the delete flow closes the viewer itself.)
  useEffect(() => {
    if (selectedPhoto && viewedIndex === -1 && !photoIdToDelete) closePhoto();
  }, [selectedPhoto, viewedIndex, photoIdToDelete, closePhoto]);

  // Only photos that still exist count (one may have expired while selecting).
  const selectedIds = selection ? listed.filter(p => selection.has(p.id)).map(p => p.id) : [];
  const allSelected = selection !== null && listed.length > 0 && selectedIds.length === listed.length;
  // Leave select mode when the gallery empties.
  useEffect(() => {
    if (selection && photos.length === 0) setSelection(null);
  }, [selection, photos.length]);

  const previous = viewedIndex > 0 ? () => showPhoto(listed[viewedIndex - 1]) : undefined;
  const next = viewedIndex >= 0 && viewedIndex < listed.length - 1 ? () => showPhoto(listed[viewedIndex + 1]) : undefined;

  return (
    <div className="app-h w-full bg-gray-900 text-white flex flex-col">
      <AppHeader onBack={onSwitchView} />
      <main className="flex min-h-0 flex-grow flex-col">
      <div className="flex items-center justify-between gap-2 px-4 pt-4">
        <h1 className="text-xl font-bold">{t('gallery.title')}</h1>
        {photos.length > 0 && !selection && (
          <button type="button" onClick={() => setSelection(new Set())} className="min-h-11 rounded-md px-3 text-sm font-semibold text-blue-300 hover:text-blue-200">
            {t('gallery.select')}
          </button>
        )}
      </div>
      {photos.length > 0 && (
        <div role="group" aria-label={t('gallery.show')} className="flex gap-2 px-4 pt-2">
          {([['all', t('gallery.filter.all')], ['photo', t('gallery.filter.photo')], ['video', t('gallery.filter.video')]] as const).map(([id, label]) => (
            <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)} className={`min-h-9 rounded-full px-4 text-sm font-semibold ${filter === id ? 'bg-white text-gray-900' : 'bg-gray-700 text-gray-200 hover:bg-gray-600'}`}>
              {label}
            </button>
          ))}
        </div>
      )}
      {selection && (
        <div role="toolbar" aria-label={t('gallery.toolbar')} className="flex flex-wrap items-center gap-2 px-4 pt-2">
          <span role="status" className="me-auto text-sm text-gray-300">{tn('gallery.selected', selectedIds.length)}</span>
          <button type="button" onClick={() => setSelection(allSelected ? new Set() : new Set(listed.map(p => p.id)))} className="min-h-11 rounded-md bg-gray-700 px-3 text-sm hover:bg-gray-600">
            {allSelected ? t('gallery.clearSelection') : t('gallery.selectAll')}
          </button>
          <button type="button" disabled={selectedIds.length === 0} onClick={handleShareSelected} className="min-h-11 rounded-md bg-gray-700 px-3 text-sm hover:bg-gray-600 disabled:opacity-40 disabled:hover:bg-gray-700">
            {t('gallery.shareSelected')}
          </button>
          <button type="button" disabled={selectedIds.length === 0} onClick={handleDownloadSelected} className="min-h-11 rounded-md bg-gray-700 px-3 text-sm hover:bg-gray-600 disabled:opacity-40 disabled:hover:bg-gray-700">
            {t('gallery.downloadSelected')}
          </button>
          <button type="button" disabled={selectedIds.length === 0} onClick={() => openDeleteMany(selectedIds)} className="min-h-11 rounded-md bg-red-600 px-3 text-sm font-semibold hover:bg-red-500 disabled:opacity-40 disabled:hover:bg-red-600">
            {t('gallery.deleteSelected')}
          </button>
          <button type="button" onClick={() => setSelection(null)} className="min-h-11 rounded-md px-3 text-sm hover:bg-gray-700">
            {t('common.cancel')}
          </button>
        </div>
      )}
      {photos.length > 0 && (
        <p className="px-4 pt-1 text-xs text-gray-400" data-testid="gallery-storage-usage">
          {t('gallery.used', {
            items:
              videos.length === 0
                ? tn('gallery.photos', photos.length)
                : stills.length === 0
                  ? tn('gallery.videos', videos.length)
                  : `${tn('gallery.photos', stills.length)}, ${tn('gallery.videos', videos.length)}`,
            size: formatBytes(sizeOf(photos)),
          })}
          {videos.length > 0 && stills.length > 0 && <> {t('gallery.usedVideos', { size: formatBytes(sizeOf(videos)) })}</>}
          {freeBytes !== null && <> {t('gallery.free', { size: formatBytes(freeBytes) })}</>}
          {isLowOnSpace(freeBytes) && <span className="font-semibold text-amber-300"> {t('gallery.low')}</span>}
        </p>
      )}
      {photos.length > 0 && (
        <details className="px-4 text-xs text-gray-400" data-testid="gallery-storage-note">
          <summary className="inline-flex min-h-11 cursor-pointer items-center text-blue-300 hover:text-blue-200">{t(videos.length > 0 ? 'gallery.where.both' : 'gallery.where.photos')}</summary>
          <p className="pb-2">
            {t(videos.length > 0 ? 'gallery.whereText.both' : 'gallery.whereText.photos')}
            {getPhotoTtlMs() !== null && <> {t('gallery.removedAfter', { time: t(PHOTO_TTL_OPTIONS.find(option => option.ms === getPhotoTtlMs())!.key as 'ttl.hour') })}</>}
          </p>
        </details>
      )}
      {photos.length > 0 && listed.length === 0 ? (
        <div role="status" className="flex-grow flex flex-col items-center justify-center text-gray-400">
          <GalleryIcon className="w-16 h-16 mb-4" />
          <p>{filter === 'video' ? t('gallery.emptyVideos') : t('gallery.empty')}</p>
        </div>
      ) : photos.length === 0 ? (
        // Display a message when the gallery is empty
        <div role="status" className="flex-grow flex flex-col items-center justify-center text-gray-400">
          <GalleryIcon className="w-16 h-16 mb-4" />
          <p>{t('gallery.empty')}</p>
          <p>{t('gallery.emptyHint')}</p>
        </div>
      ) : (
        // Display the photos, a heading for each day
        <div className="flex-grow overflow-y-auto p-2">
          {days.map(day => (
            <section key={day.key} aria-labelledby={`day-${day.key}`} className="mb-4">
              <h2 id={`day-${day.key}`} className="px-1 pb-2 pt-1 text-base font-semibold">
                {day.label}
                {day.label !== day.date && <span className="font-normal text-gray-400"> · {day.date}</span>}
              </h2>
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-2">
                {day.photos.map((photo) => (
                  <button key={photo.id} type="button" {...longPress(photo.id, !selection)} className={`relative aspect-square select-none [-webkit-touch-callout:none] bg-gray-700 rounded-lg overflow-hidden cursor-pointer ${selection?.has(photo.id) ? 'ring-4 ring-blue-500' : ''} transform hover:scale-105 motion-reduce:transform-none transition-transform`} onClick={() => (selection ? toggleSelected(photo.id) : openPhoto(photo))} aria-pressed={selection ? selection.has(photo.id) : undefined} aria-label={t(`gallery.${selection ? 'pick' : 'open'}.${photo.kind === 'video' ? 'video' : 'photo'}` as const, { when: photoDescription(photo) })}>
                    <img src={photo.thumbUrl} alt="" draggable={false} className="pointer-events-none h-full w-full object-cover" loading="lazy" />
                    {photo.kind === 'video' && (
                      <span aria-hidden="true" data-testid="video-badge" className="absolute bottom-1 left-1 flex items-center gap-1 rounded bg-black/70 px-1.5 py-0.5 text-xs font-semibold text-white">
                        <svg viewBox="0 0 24 24" className="h-3 w-3" fill="currentColor"><path d="M8 5v14l11-7z" /></svg>
                        {formatDuration(photo.durationMs ?? 0)}
                      </span>
                    )}
                    {selection && (
                      <span aria-hidden="true" className={`absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full border-2 text-sm font-bold ${selection.has(photo.id) ? 'border-blue-500 bg-blue-500 text-white' : 'border-white bg-black/30'}`}>
                        {selection.has(photo.id) ? '✓' : ''}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
      </main>
      {/* Modals are rendered conditionally based on state */}
      {selectedPhoto && <PhotoModal photo={selectedPhoto} before={listed[viewedIndex - 1]} after={listed[viewedIndex + 1]} position={viewedIndex + 1} total={listed.length} onPrevious={previous} onNext={next} onClose={closePhoto} onDelete={requestDelete} onShare={handleShare} onDownload={handleDownload} />}
      {idsToDelete && <ConfirmationDialog count={idsToDelete.length} noun={nounFor(idsToDelete)} onConfirm={handleConfirmDeleteMany} onCancel={closeDeleteMany} />}
      {photoIdToDelete && <ConfirmationDialog noun={nounFor([photoIdToDelete])} onConfirm={handleConfirmDelete} onCancel={handleCancelDelete} />}
    </div>
  );
};
