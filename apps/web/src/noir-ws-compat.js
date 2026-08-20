(() => {
  const NativeWebSocket = window.WebSocket;
  if (!NativeWebSocket || window.__NOIR_WS_COMPAT__) return;

  class NoirWebSocket extends NativeWebSocket {
    constructor(url, protocols) {
      let nextUrl = url;
      let nextProtocols = protocols;
      let token = null;
      const list = Array.isArray(protocols) ? protocols : protocols ? [protocols] : [];
      for (const protocol of list) {
        if (typeof protocol === 'string' && protocol.startsWith('wolvex-bearer.')) {
          token = protocol.slice('wolvex-bearer.'.length);
          break;
        }
      }
      if (!token && list.length >= 2 && list[0] === 'bearer') token = list[1];
      if (!token && typeof protocols === 'string' && protocols.startsWith('wolvex-bearer.')) {
        token = protocols.slice('wolvex-bearer.'.length);
      }
      if (token) {
        const parsed = new URL(String(url), window.location.href);
        parsed.searchParams.set('access_token', token);
        nextUrl = parsed.toString();
        nextProtocols = undefined;
      }
      super(nextUrl, nextProtocols);
    }
  }

  Object.defineProperties(NoirWebSocket, {
    CONNECTING: { value: NativeWebSocket.CONNECTING },
    OPEN: { value: NativeWebSocket.OPEN },
    CLOSING: { value: NativeWebSocket.CLOSING },
    CLOSED: { value: NativeWebSocket.CLOSED },
  });

  window.WebSocket = NoirWebSocket;
  window.__NOIR_WS_COMPAT__ = true;
})();
