// CF Workers / edge: WebSocket is a global
// Node.js: WebSocket is global in Node 22+, fallback to ws package otherwise
let _WebSocket;
if (typeof WebSocket !== "undefined") {
  _WebSocket = WebSocket;
} else if (typeof global !== "undefined" && global.WebSocket) {
  _WebSocket = global.WebSocket;
} else {
  // Node.js fallback — only reached in local dev, not in CF Workers
  try {
    _WebSocket = (await import("ws")).default;
  } catch {}
}
export { _WebSocket as WebSocket };
