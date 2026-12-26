// Loads the app, and says so on the page if it cannot start. Otherwise it would show "Loading…" forever.
import('./main.ts').catch((e: Error) => {
  const p = document.createElement('p');
  p.className = 'message';
  p.setAttribute('role', 'alert');
  p.textContent = `The app could not start: ${e.message}. Check your connection and reload the page.`;
  document.getElementById('app')!.replaceChildren(p);
});
