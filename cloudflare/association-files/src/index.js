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

    return new Response("Not found", {
      status: 404,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  },
};
