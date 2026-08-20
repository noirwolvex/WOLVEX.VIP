(() => {
  const NativeWebSocket = window.WebSocket;
  if (!NativeWebSocket || window.__WOLVEX_CHAT_WS_FIXED__) return;

  class WolvexWebSocket extends NativeWebSocket {
    constructor(url, protocols) {
      let normalizedProtocols = protocols;

      if (Array.isArray(protocols) && protocols.length === 2 && protocols[0] === 'bearer') {
        const token = String(protocols[1] || '');
        if (token && !token.startsWith('wolvex-bearer.')) {
          normalizedProtocols = [`wolvex-bearer.${token}`];
        }
      }

      super(url, normalizedProtocols);
    }
  }

  window.WebSocket = WolvexWebSocket;
  window.__WOLVEX_CHAT_WS_FIXED__ = true;
})();
