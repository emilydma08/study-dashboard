// Everything that talks to YouTube: reading links, and one player that lives
// for as long as the app is open.

const HOSTS = ['youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtube-nocookie.com', 'youtu.be'];
const PRIVATE_LISTS = ['WL', 'LL', 'LM'];

// Turns a link into { type: 'playlist', list, index } or { type: 'video', video },
// or { error } with a message to show.
export function parseYouTubeLink(text) {
  const link = text.trim();
  if (!link) return { error: 'Paste a YouTube link first.' };

  let url;
  try {
    url = new URL(/^https?:\/\//i.test(link) ? link : `https://${link}`);
  } catch {
    return { error: 'That isn’t a link. Copy it from YouTube’s address bar or Share button.' };
  }
  const host = url.hostname.toLowerCase().replace(/^www\./, '');
  if (!HOSTS.includes(host)) return { error: 'That isn’t a YouTube link.' };

  const parts = url.pathname.split('/').filter(Boolean);
  let video = url.searchParams.get('v');
  if (host === 'youtu.be') video = parts[0];
  else if (['embed', 'shorts', 'live'].includes(parts[0])) video = parts[1];
  const hasVideo = /^[\w-]{11}$/.test(video ?? '');

  const list = url.searchParams.get('list');
  if (list && PRIVATE_LISTS.includes(list) && !hasVideo) {
    return { error: 'Watch later and Liked videos are always private, so they can’t play here.' };
  }
  // Mixes (RD...) are made up for each viewer and can't be embedded as a list.
  const isMix = list?.startsWith('RD');
  if (list && !isMix && !PRIVATE_LISTS.includes(list) && /^[\w-]{10,}$/.test(list)) {
    const index = Math.max(0, (Number.parseInt(url.searchParams.get('index'), 10) || 1) - 1);
    return { type: 'playlist', list, index };
  }
  if (hasVideo) return { type: 'video', video };
  if (isMix) return { error: 'YouTube mixes can’t play here. Use a normal playlist or a video.' };
  return { error: 'That link isn’t a playlist or a video.' };
}

export function errorMessage(code) {
  // YouTube uses 101 and 150 for several reasons, so this can't be more exact.
  if (code === 100 || code === 101 || code === 150) {
    return 'YouTube won’t play this video here. It may be private, removed, or not allowed on other sites.';
  }
  if (code === 2) return 'YouTube didn’t recognise this link.';
  if (code === 153) return 'YouTube blocked the player. Open the app from http://localhost, not as a file.';
  return 'This video couldn’t be played.';
}

function embedAddress(source) {
  const options = new URLSearchParams({
    enablejsapi: '1',
    origin: window.location.origin,
    playsinline: '1',
    rel: '0',
    fs: '0', // Hides YouTube's own full screen button, which would cover the timer.
  });
  if (source.type === 'video') return `https://www.youtube.com/embed/${source.video}?${options}`;
  options.set('list', source.list);
  options.set('index', source.index);
  return `https://www.youtube.com/embed/videoseries?${options}`;
}

let apiLoading = null;
function loadApi() {
  apiLoading ??= new Promise((resolve, reject) => {
    if (window.YT?.Player) return resolve(window.YT);
    window.onYouTubeIframeAPIReady = () => resolve(window.YT);
    const script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    script.onerror = () => {
      apiLoading = null; // So that it can be tried again.
      script.remove();
      reject(new Error('YouTube could not be reached'));
    };
    document.head.append(script);
  });
  return apiLoading;
}

// Makes the one player. It adds its iframe to holder the first time something is
// loaded, and keeps using that iframe. React never touches it, so changing the
// layout can't reload it. onChange gets { ready, playing, error }.
export function createPlayer(holder, onChange) {
  let iframe = null;
  let api = null; // YouTube's player object, once it is ready.
  let source = null;
  let inPlayer = null; // The source the iframe has now.
  let wantsPlay = false; // Asked to play before the player was ready.
  let volume = 60;
  let shuffle = false;
  let fresh = true; // Nothing from this playlist has played yet.
  let startWhenCued = false;

  // YouTube forgets shuffle whenever a playlist loads, and always opens on the
  // first video. So shuffle again here, and start from the new first one.
  function begin() {
    if (fresh && shuffle && source.type === 'playlist') {
      api.setShuffle(true);
      api.playVideoAt(0);
    } else {
      api.playVideo();
    }
  }

  function put(play) {
    if (inPlayer === source) {
      if (play) begin();
      return;
    }
    inPlayer = source;
    fresh = true;
    startWhenCued = false;
    if (source.type === 'video') {
      if (play) api.loadVideoById(source.video);
      else api.cueVideoById(source.video);
    } else {
      const list = { listType: 'playlist', list: source.list, index: source.index };
      startWhenCued = play && shuffle; // It can only be shuffled once it is there.
      if (play && !shuffle) api.loadPlaylist(list);
      else api.cuePlaylist(list);
    }
  }

  function handleState({ data }) {
    const { PLAYING, BUFFERING, ENDED, CUED } = window.YT.PlayerState;
    if (data === CUED && startWhenCued) {
      startWhenCued = false;
      begin();
    }
    if (data === PLAYING && source?.type === 'playlist') {
      api.setLoop(true);
      // Say it again now that the playlist is surely there. This also covers
      // starting with YouTube's own play button.
      if (fresh) api.setShuffle(shuffle);
      fresh = false;
    }
    if (data === ENDED && source?.type === 'video') {
      api.seekTo(0); // A single video repeats, so the music doesn't stop.
      api.playVideo();
      return;
    }
    if (data === PLAYING) onChange({ playing: true, error: null });
    else if (data !== BUFFERING) onChange({ playing: false });
  }

  async function start() {
    onChange({ error: null });
    inPlayer = source;
    fresh = true;
    iframe = document.createElement('iframe');
    iframe.title = 'YouTube video';
    iframe.referrerPolicy = 'strict-origin-when-cross-origin';
    iframe.allow = 'autoplay; encrypted-media; picture-in-picture';
    iframe.src = embedAddress(source);
    const mine = iframe;
    // YouTube's script can only talk to the iframe once its page has loaded.
    const pageLoaded = new Promise((resolve) => (mine.onload = resolve));
    holder.append(mine);
    try {
      const [YT] = await Promise.all([loadApi(), pageLoaded]);
      if (iframe !== mine) return; // Removed while YouTube was loading.
      const player = new YT.Player(iframe, {
        events: {
          onReady: () => {
            if (iframe !== mine) return;
            api = player;
            api.setVolume(volume);
            onChange({ ready: true });
            put(wantsPlay);
          },
          onStateChange: (event) => iframe === mine && handleState(event),
          onError: ({ data }) =>
            iframe === mine && onChange({ playing: false, error: errorMessage(data) }),
        },
      });
    } catch {
      if (iframe !== mine) return;
      remove();
      onChange({ error: 'YouTube couldn’t be reached. Check your connection, then press play.' });
    }
  }

  function remove() {
    api?.destroy();
    iframe?.remove();
    api = null;
    iframe = null;
    inPlayer = null;
    onChange({ ready: false, playing: false, error: null });
  }

  return {
    load(newSource, play) {
      source = newSource;
      wantsPlay = play;
      onChange({ error: null });
      if (api) put(play);
      else if (!iframe) start();
    },
    play() {
      wantsPlay = true;
      if (api) begin();
      else if (!iframe && source) start();
    },
    pause() {
      wantsPlay = false;
      startWhenCued = false;
      api?.pauseVideo();
    },
    next: () => api?.nextVideo(),
    previous: () => api?.previousVideo(),
    setVolume(percent) {
      volume = percent;
      api?.setVolume(percent);
    },
    // Changes the order of what comes next. The current video plays on.
    setShuffle(on) {
      shuffle = on;
      if (api && !fresh && source?.type === 'playlist') api.setShuffle(on);
    },
    // Where to watch the current video on YouTube itself.
    address: () => api?.getVideoUrl?.() ?? null,
    remove,
  };
}
