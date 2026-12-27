try {
  const saved = JSON.parse(localStorage.getItem('framepeg.v1') || '{}').theme;
  if (saved === 'light' || saved === 'dark') document.documentElement.dataset.theme = saved;
} catch (e) {}
