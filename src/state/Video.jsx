import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { playlists as filePlaylists } from '../config/playlists.js';
import { newId } from '../lib/id.js';
import { loadVideoPrefs, saveVideoPrefs } from '../lib/storage.js';
import { FULL, isStacked, sizeLimits, snapSize, stepSize } from '../lib/videoSize.js';
import { createPlayer, parseYouTubeLink } from '../lib/youtube.js';
import { useAppData } from './AppData.jsx';
import { addPlaylist } from './actions.js';

const VideoContext = createContext(null);
export const useVideo = () => useContext(VideoContext);

const fromFile = filePlaylists.map((item) => ({ ...item, id: `file:${item.url}`, fromFile: true }));

const currentLimits = () =>
  sizeLimits({ width: window.innerWidth, height: window.innerHeight, stacked: isStacked() });

export function VideoProvider({ children }) {
  const { data, update } = useAppData();
  const [prefs, setPrefs] = useState(loadVideoPrefs);
  const [status, setStatus] = useState({ ready: false, playing: false, error: null });
  const [dragging, setDragging] = useState(false);
  const holder = useRef(null); // The element the player puts its iframe in.
  const player = useRef(null);
  const playNext = useRef(false); // Whether the next playlist should start by itself.

  const playlists = [...fromFile, ...data.playlists];
  const current = playlists.find((item) => item.id === prefs.playlistId) ?? playlists[0] ?? null;
  const url = current?.url;
  const source = url ? parseYouTubeLink(url) : null;

  useEffect(() => {
    saveVideoPrefs(prefs);
  }, [prefs]);

  // Load a playlist when it is chosen. Nothing is loaded from YouTube before then.
  useEffect(() => {
    player.current ??= createPlayer(holder.current, (changes) =>
      setStatus((last) => ({ ...last, ...changes })),
    );
    const next = url ? parseYouTubeLink(url) : null;
    if (next && !next.error) player.current.load(next, playNext.current);
    else player.current.remove();
    playNext.current = false;
  }, [url]);

  useEffect(() => player.current.setVolume(prefs.volume), [prefs.volume]);
  useEffect(() => player.current.setShuffle(prefs.shuffle), [prefs.shuffle]);

  const change = (changes) => setPrefs((last) => ({ ...last, ...changes }));
  function setSize(size) {
    setPrefs((last) => {
      const next = typeof size === 'function' ? size(last.size) : size;
      return { ...last, size: next, lastSplit: next === FULL ? last.lastSplit : next };
    });
  }

  function choose(id) {
    if (id === current?.id) return;
    playNext.current = true;
    change({ playlistId: id });
  }

  // Returns an error message, or nothing if it worked. The current music keeps
  // playing; the new playlist only opens by itself if it is the first one.
  function add({ name, url }) {
    const link = parseYouTubeLink(url);
    if (link.error) return link.error;
    const id = newId();
    const fallback = `${link.type === 'video' ? 'Video' : 'Playlist'} ${playlists.length + 1}`;
    update((data) => addPlaylist(data, { id, name: name.trim() || fallback, url: url.trim() }));
    if (!current) change({ playlistId: id });
  }

  // Follows the pointer from anywhere in the window, so it can't get stuck.
  function startDrag(event, startSize) {
    event.preventDefault();
    const stacked = isStacked();
    const start = stacked ? event.clientY : event.clientX;
    const extent = stacked ? window.innerHeight - 72 : window.innerWidth;
    const limits = currentLimits();
    setDragging(true);

    function move(event) {
      const moved = (stacked ? event.clientY : event.clientX) - start;
      setSize(snapSize(startSize + (moved / extent) * 100, limits));
    }
    function stop() {
      setDragging(false);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', stop);
      window.removeEventListener('pointercancel', stop);
      window.removeEventListener('blur', stop);
    }
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', stop);
    window.addEventListener('pointercancel', stop);
    window.addEventListener('blur', stop);
  }

  const value = {
    holder,
    playlists,
    current,
    isSingleVideo: source?.type === 'video',
    playing: status.playing,
    error: source?.error ?? status.error,
    addressOnYouTube: () => player.current?.address() ?? url,

    size: prefs.size,
    hidden: prefs.hidden,
    volume: prefs.volume,
    shuffle: prefs.shuffle,
    dragging,

    play: () => player.current.play(),
    pause: () => player.current.pause(),
    next: () => player.current.next(),
    previous: () => player.current.previous(),
    setVolume: (volume) => change({ volume }),
    toggleShuffle: () => setPrefs((last) => ({ ...last, shuffle: !last.shuffle })),
    choose,
    add,

    setSize,
    slideTo: (size) => setSize(snapSize(size, currentLimits())),
    step: (amount) => setSize((size) => stepSize(size, amount, currentLimits())),
    leaveFull: () => setPrefs((last) => ({ ...last, size: last.lastSplit })),
    startDrag,
    hide() {
      player.current.pause();
      change({ hidden: true });
    },
    show: () => change({ hidden: false }),
  };

  return <VideoContext value={value}>{children}</VideoContext>;
}
