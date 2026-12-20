document.addEventListener('DOMContentLoaded', () => {
  if (localStorage.getItem('ads') !== 'true') return;

  const MONETAG = "https://uplcm.com/4/12468564";
  const COOLDOWN = 30000;
  let last = 0;

  const openMonetag = () => {
    try {
      const w = window.open(MONETAG, "_blank");
      try { window.focus(); } catch (e) {}
      try { self.focus(); } catch (e) {}
      if (w) { try { w.blur(); } catch (e) {} return true; }
    } catch (e) {}
    return false;
  };

  const onInteract = () => {
    if (localStorage.getItem('ads') !== 'true') return;
    const now = Date.now();
    if (now - last < COOLDOWN) return;
    last = now;
    openMonetag();
  };

  ['click', 'touchstart'].forEach((ev) =>
    document.addEventListener(ev, onInteract, true)
  );
});
