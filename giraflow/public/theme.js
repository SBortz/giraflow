// Before anything is painted, so that a dark page does not begin with a white flash. The colours are in global.css.
// ?theme=dark and ?theme=light come first, so that a recording always looks the same. Then what somebody has chosen here.
// A model inside of another page only follows its address, and what the system prefers does not matter.
{
  const isEmbedded = 'embedded' in document.currentScript.dataset;
  const asked = new URLSearchParams(location.search).get('theme');
  let chosen = null;
  try {
    if (!isEmbedded) chosen = localStorage.getItem('giraflow-theme');
  } catch {
    // Somebody does not allow pages to keep anything
  }
  if ((asked ?? chosen) === 'dark') document.documentElement.dataset.theme = 'dark';
}
