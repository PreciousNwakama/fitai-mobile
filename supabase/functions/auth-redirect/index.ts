const headers = {
  "content-type": "text/html; charset=utf-8",
  "cache-control": "no-store",
  "x-content-type-options": "nosniff",
  "referrer-policy": "no-referrer",
  "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'"
};

Deno.serve((request) => {
  const requestUrl = new URL(request.url);
  const requestedScreen = requestUrl.searchParams.get("screen");
  const screen = requestedScreen === "reset-password" ? "reset-password" : "verified";
  const isRecovery = screen === "reset-password";
  const title = isRecovery ? "Continue password reset" : "Email confirmed";
  const copy = isRecovery
    ? "Your secure password-reset link is ready. Continue in Peefit to choose a new password."
    : "Your email address has been confirmed. Continue in Peefit to finish signing in.";

  return new Response(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover" />
  <meta name="theme-color" content="#f8f7fb" />
  <title>${title} | Peefit</title>
  <style>
    *{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;background:linear-gradient(145deg,#f8f7fb,#eef9f5);color:#182033;font-family:system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}.card{width:min(100%,440px);padding:36px 28px;border:1px solid #e4dff0;border-radius:28px;background:#fff;box-shadow:0 20px 60px rgba(43,31,74,.14);text-align:center}.mark{display:grid;place-items:center;width:66px;height:66px;margin:0 auto 22px;border-radius:22px;background:linear-gradient(145deg,#7b48e8,#5130bd);color:#fff;font-size:30px;font-weight:800}h1{margin:0 0 12px;font-size:28px;line-height:1.15}p{margin:0 auto 26px;max-width:340px;color:#667085;font-size:16px;line-height:1.55}.button{display:flex;align-items:center;justify-content:center;width:100%;min-height:54px;border-radius:17px;background:#6938d3;color:#fff;text-decoration:none;font-size:16px;font-weight:750}.hint{margin-top:18px;font-size:13px;color:#8a8497}.error{display:none;margin-top:18px;padding:12px;border-radius:12px;background:#fff1f3;color:#a91d3a;font-size:14px}
  </style>
</head>
<body>
  <main class="card">
    <div class="mark" aria-hidden="true">P</div>
    <h1>${title}</h1>
    <p>${copy}</p>
    <a class="button" id="open-app" href="#">Open Peefit</a>
    <div class="hint">If Peefit does not open, install it on this device or open the app manually.</div>
    <div class="error" id="error"></div>
  </main>
  <script>
    (function(){
      var params=new URLSearchParams(window.location.search);
      params.delete('screen');
      var suffix=params.toString();
      var deepLink='peefit://auth/${screen}'+(suffix?'?'+suffix:'')+window.location.hash;
      var error=params.get('error_description')||params.get('error');
      var button=document.getElementById('open-app');
      button.href=deepLink;
      if(error){
        document.querySelector('h1').textContent='This link could not be completed';
        document.querySelector('p').textContent='Request a new email from Peefit and try again.';
        var errorBox=document.getElementById('error');
        errorBox.textContent=String(error).replace(/\\+/g,' ');
        errorBox.style.display='block';
        button.style.display='none';
      }
    })();
  </script>
</body>
</html>`, { status: 200, headers });
});
