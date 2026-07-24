(() => {
  const form = document.querySelector('#settings-form');
  const allowed = ['mode','images','avatars','emoji','media','theme','font','spacing','limit'];
  if (form) {
    const saved = new URLSearchParams(localStorage.getItem('takusuki-lite-settings') || '');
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
