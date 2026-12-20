"use strict";
// CF Workers / edge: WebSocket is a global
let _WebSocket;
if (typeof WebSocket !== "undefined") {
  _WebSocket = WebSocket;
} else if (typeof global !== "undefined" && global.WebSocket) {
  _WebSocket = global.WebSocket;
} else {
  try {
    _WebSocket = require("ws");
  } catch {}
}
module.exports = { WebSocket: _WebSocket };
