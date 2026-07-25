(() => {
  const form = document.querySelector('#settings-form');
  const allowed = ['mode','images','avatars','emoji','media','theme','font','spacing','limit'];
  const saved = new URLSearchParams(localStorage.getItem('takusuki-lite-settings') || '');
  const root = document.documentElement;
  const theme = saved.get('theme');
  if (['light','dark','auto'].includes(theme)) {
    root.classList.remove('theme-light','theme-dark','theme-auto');
    root.classList.add(`theme-${theme}`);
  }
  for (const link of document.querySelectorAll('.side-nav a,.bottom-nav a')) {
    if (link.pathname === location.pathname || (link.pathname === '/channels' && location.pathname.startsWith('/channels/'))) link.setAttribute('aria-current', 'page');
  }
  if (form) {
    for (const name of allowed) if (saved.has(name) && form.elements[name]) form.elements[name].value = saved.get(name);
    form.addEventListener('submit', () => {
      const data = new FormData(form);
      const params = new URLSearchParams();
      for (const name of allowed) if (data.has(name)) params.set(name, data.get(name));
      localStorage.setItem('takusuki-lite-settings', params.toString());
    });
  }
  for (const writeForm of document.querySelectorAll('.write-form')) {
    writeForm.addEventListener('submit', () => {
      const button = writeForm.querySelector('button[type="submit"], button:not([type])');
      const status = writeForm.querySelector('.form-status');
      if (button) {
        button.disabled = true;
        button.textContent = writeForm.dataset.writingLabel || '送信中…';
      }
      if (status) status.textContent = '送信しています。';
    });
  }
})();
