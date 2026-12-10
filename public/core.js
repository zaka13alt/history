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
  }
});
