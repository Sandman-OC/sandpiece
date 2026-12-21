// The password screen's page. It carries the same manifest, icon and Home
// Screen tags as index.html, so Safari's Add to Home Screen gives the
// Sandpiece name and icon even when it is added from this screen.

function escapeAttribute(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function loginPage({ next, wrong }: { next: string; wrong: boolean }): string {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <meta name="theme-color" content="#14202b" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-title" content="Sandpiece" />
    <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
    <meta name="robots" content="noindex" />
    <link rel="manifest" href="/manifest.webmanifest" />
    <link rel="icon" href="/icons/icon.svg" type="image/svg+xml" />
    <link rel="apple-touch-icon" href="/icons/apple-touch-icon.png" />
    <title>Sandpiece</title>
    <style>
      :root { color-scheme: dark; font-family: system-ui, -apple-system, 'Segoe UI', sans-serif; background: #14202b; color: #eef3f6; }
      html { -webkit-text-size-adjust: 100%; text-size-adjust: 100%; }
      body { margin: 0; min-height: 100dvh; display: grid; place-items: center; }
      form { display: grid; gap: 12px; width: min(320px, calc(100vw - 48px)); padding: 24px; }
      h1 { margin: 0 0 4px; font-size: 2rem; display: flex; align-items: center; gap: 14px; }
      h1 img { width: 56px; height: 56px; border-radius: 12px; border: 1px solid #2c3d4b; }
      p { margin: 0; color: #a9bac6; }
      .wrong { color: #ff9d94; }
      input, button { font: inherit; font-size: 1rem; padding: 10px 12px; border-radius: 8px; }
      input { border: 1px solid #3a4f60; background: #0f1820; color: inherit; }
      input:focus { outline: 2px solid #7cc4f2; border-color: #7cc4f2; }
      button { border: 0; background: #7cc4f2; color: #0b1620; font-weight: 600; cursor: pointer; }
    </style>
  </head>
  <body>
    <form method="post" action="/login">
      <h1><img src="/icons/icon-192.png" alt="" />Sandpiece</h1>
      <p>Enter the password to play.</p>
      ${wrong ? '<p class="wrong" role="alert">That password is not right.</p>' : ''}
      <input type="hidden" name="next" value="${escapeAttribute(next)}" />
      <input type="password" name="password" aria-label="Password" placeholder="Password" autocomplete="current-password" required autofocus />
      <button type="submit">Open</button>
    </form>
  </body>
</html>
`;
}
