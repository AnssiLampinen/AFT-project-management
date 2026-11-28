// The server POSTs to whatever endpoint a browser gives us, so only accept the browser
// vendors' push services. Anything else would let a member make the server call
// arbitrary URLs.
const PUSH_HOSTS = [
  /^fcm\.googleapis\.com$/, // Chrome, Edge (Chromium), Android
  /^updates\.push\.services\.mozilla\.com$/, // Firefox
  /^web\.push\.apple\.com$/, // Safari, iOS home screen apps
  /^[a-z0-9-]+\.notify\.windows\.com$/, // legacy Edge / Windows
];

export function isPushEndpoint(endpoint: string): boolean {
  try {
    const url = new URL(endpoint);
    return url.protocol === "https:" && !url.port && PUSH_HOSTS.some((re) => re.test(url.hostname));
  } catch {
    return false;
  }
}
