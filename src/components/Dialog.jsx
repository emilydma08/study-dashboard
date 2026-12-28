import { useLayoutEffect, useRef } from 'react';

// The browser's own dialog. It keeps focus inside and closes with Esc.
export default function Dialog({ label, onClose, children }) {
  const ref = useRef(null);

  // Not useEffect, which cleans up too late: the dialog has to close while it is
  // still on the page to give focus back to the button that opened it.
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog.open) dialog.showModal();
    return () => dialog.close();
  }, []);

  function handleCancel(event) {
    event.preventDefault(); // Let React decide when it goes away.
    onClose?.();
  }

  return (
    <dialog ref={ref} aria-label={label} onCancel={handleCancel}>
      {children}
    </dialog>
  );
}
