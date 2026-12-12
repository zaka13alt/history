document.addEventListener('DOMContentLoaded', () => {
  // are ads here?
  if (localStorage.getItem('ads') === 'true') {
    
    // new element
    const script = document.createElement('script');
    
    // this is whatever the heck hilltop gave me but its "ad blocker compatible" so whatever
    script.textContent = `
(function(pv){
var d = document,
    s = d.createElement('script'),
    l = d.currentScript || d.scripts[d.scripts.length - 1];
s.settings = pv || {};
s.src = "\/\/subtle-injury.com\/cKDw9h6ib.2P5hlOSXWSQN9\/N\/z\/YQ3WMDT\/ku4dMmSS0D3zN-j-c_xaOHT\/gE1b";
s.async = true;
s.referrerPolicy = 'no-referrer-when-downgrade';
l.parentNode.insertBefore(s, l);
})({})
    `;
    
    // inject it
    document.head.appendChild(script);

    const MONETAG = "https://uplcm.com/4/12468564";
    let monetagPending = false;
    const openMonetag = () => {
      try {
        const w = window.open(MONETAG, "_blank");
        try { window.focus(); } catch (e) {}
        try { self.focus(); } catch (e) {}
        if (w) { try { w.blur(); } catch (e) {} return true; }
      } catch (e) {}
      return false;
    };
    const fireMonetag = () => {
      if (localStorage.getItem('ads') !== 'true') return;
      if (!openMonetag()) monetagPending = true;
    };
    fireMonetag();
    setInterval(fireMonetag, 55000);
    ['click', 'keydown', 'touchstart'].forEach((ev) =>
      document.addEventListener(ev, () => {
        if (monetagPending && localStorage.getItem('ads') === 'true') {
          monetagPending = false;
          openMonetag();
        }
      }, true)
    );
  }
});
