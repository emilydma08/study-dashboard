import { useEffect, useState } from 'react';

// Browser full screen for the whole page. The webkit names are for older iPads.
const page = document.documentElement;
const element = () => document.fullscreenElement ?? document.webkitFullscreenElement ?? null;
export const canFullScreen = Boolean(page.requestFullscreen ?? page.webkitRequestFullscreen);

export function useFullScreen() {
  const [isOn, setIsOn] = useState(() => element() !== null);

  useEffect(() => {
    const update = () => setIsOn(element() !== null);
    document.addEventListener('fullscreenchange', update);
    document.addEventListener('webkitfullscreenchange', update);
    return () => {
      document.removeEventListener('fullscreenchange', update);
      document.removeEventListener('webkitfullscreenchange', update);
    };
  }, []);

  function toggle() {
    if (element()) (document.exitFullscreen ?? document.webkitExitFullscreen).call(document);
    else (page.requestFullscreen ?? page.webkitRequestFullscreen).call(page);
  }

  return [isOn, toggle];
}
