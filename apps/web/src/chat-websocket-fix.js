(() => {
  const NativeWebSocket = window.WebSocket;
  if (!NativeWebSocket || window.__WOLVEX_CHAT_WS_FIXED__) return;

  class WolvexWebSocket extends NativeWebSocket {
    constructor(url, protocols) {
      const list = Array.isArray(protocols) ? protocols : protocols ? [protocols] : [];
      let token = null;
      for (const protocol of list) {
        if (typeof protocol === 'string' && protocol.startsWith('wolvex-bearer.')) {
          token = protocol.slice('wolvex-bearer.'.length);
          break;
        }
      }
      if (!token && list.length === 2 && list[0] === 'bearer') token = String(list[1] || '');
      if (token) {
        const parsed = new URL(String(url), window.location.href);
        parsed.searchParams.set('access_token', token);
        super(parsed.toString());
        return;
      }
      super(url, protocols);
    }
  }

  Object.defineProperties(WolvexWebSocket, {
    CONNECTING: { value: NativeWebSocket.CONNECTING },
    OPEN: { value: NativeWebSocket.OPEN },
    CLOSING: { value: NativeWebSocket.CLOSING },
    CLOSED: { value: NativeWebSocket.CLOSED },
  });

  window.WebSocket = WolvexWebSocket;
  window.__WOLVEX_CHAT_WS_FIXED__ = true;
})();
