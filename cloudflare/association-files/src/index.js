const ASSET_LINKS = [
  {
    relation: ["delegate_permission/common.handle_all_urls"],
    target: {
      namespace: "android_app",
      package_name: "com.peefit.mobile",
      sha256_cert_fingerprints: [
        "83:7D:46:DF:DA:72:D1:47:B6:8B:4E:D5:3E:D0:52:6A:D9:44:97:23:A4:4E:7D:8A:61:0F:40:B9:45:CE:D4:97",
      ],
    },
  },
];

const PROFILE_PATH = /^\/profile\/([0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})\/?$/i;

function profileFallback(profileId) {
  const appUrl = `peefit://profile/${profileId}`;
  const downloadUrl = `https://peefit.com/download?profile=${profileId}`;
  const androidIntentUrl = `intent://profile/${profileId}#Intent;scheme=peefit;package=com.peefit.mobile;S.browser_fallback_url=${encodeURIComponent(downloadUrl)};end`;
  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex">
  <title>Open profile in Peefit</title>
  <style>
    :root { color-scheme: light; font-family: Inter, system-ui, sans-serif; }
    * { box-sizing: border-box; }
    body { margin: 0; min-height: 100vh; display: grid; place-items: center; padding: 24px; background: #f7f3ed; color: #151427; }
    main { width: min(100%, 480px); padding: 40px 28px; border: 1px solid #e8e0f2; border-radius: 28px; background: #fff; text-align: center; box-shadow: 0 18px 50px rgba(43, 25, 80, .12); }
    .mark { width: 72px; height: 72px; display: grid; place-items: center; margin: 0 auto 22px; border-radius: 22px; background: linear-gradient(145deg, #6f35df, #8c5cf2); color: #fff; font-size: 34px; font-weight: 800; }
    h1 { margin: 0 0 12px; font-size: 30px; }
    p { margin: 0 0 28px; color: #656173; line-height: 1.55; }
    a { display: block; padding: 16px 20px; border-radius: 16px; font-weight: 750; text-decoration: none; }
    .primary { background: #6f35df; color: #fff; }
    .secondary { margin-top: 12px; background: #f0e9ff; color: #5c29c8; }
  </style>
</head>
<body>
  <main>
    <div class="mark">P</div>
    <h1>Peefit profile</h1>
    <p>Open this member profile securely in the Peefit app. Profile availability depends on the member's privacy settings.</p>
    <a class="primary" id="open-app" href="${appUrl}">Open in Peefit</a>
    <a class="secondary" href="${downloadUrl}">Download Peefit</a>
  </main>
  <script>
    const appUrl = ${JSON.stringify(appUrl)};
    const androidIntentUrl = ${JSON.stringify(androidIntentUrl)};
    document.getElementById("open-app").addEventListener("click", function (event) {
      event.preventDefault();
      window.location.href = /Android/i.test(navigator.userAgent) ? androidIntentUrl : appUrl;
    });
  </script>
</body>
</html>`;

  return new Response(html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "public, max-age=300",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
    },
  });
}

export default {
  async fetch(request) {
    const url = new URL(request.url);

    if (url.pathname === "/.well-known/assetlinks.json") {
      return new Response(JSON.stringify(ASSET_LINKS, null, 2), {
        status: 200,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "public, max-age=3600",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }

    const profileMatch = url.pathname.match(PROFILE_PATH);
    if (profileMatch) {
      return profileFallback(profileMatch[1]);
    }

    return new Response("Not found", {
      status: 404,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  },
};
