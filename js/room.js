import { normalizeRoomCode } from './config.js';

const SID_KEY = 'pomic_ws_sid_v1';

/**
 * Real cross-device WebSocket room client for pomic.
 * Connects to ws(s)://<host>/ws, handles session resume, auto-reconnect,
 * keepalive pings, and queued outbound commands.
 */
export function createRoomSync({ onMessage, onConnectionChange }) {
  let ws = null;
  let sessionId = loadSessionId();
  let connected = false;
  let intentionallyClosed = false;
  let reconnectTimer = null;
  let pingTimer = null;
  let retryAttempt = 0;
  let currentRoom = null;
  const pendingQueue = [];

  function loadSessionId() {
    try {
      const val = sessionStorage.getItem(SID_KEY);
      return val && /^[a-f0-9-]{20,64}$/i.test(val) ? val : null;
    } catch {
      return null;
    }
  }

  function saveSessionId(id) {
    sessionId = id;
    try {
      sessionStorage.setItem(SID_KEY, id);
    } catch {
      // Ignore storage errors
    }
  }

  function buildWsUrl() {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const base = `${proto}//${window.location.host}/ws`;
    return sessionId ? `${base}?sid=${encodeURIComponent(sessionId)}` : base;
  }

  function stopPing() {
    if (pingTimer) {
      clearInterval(pingTimer);
      pingTimer = null;
    }
  }

  function startPing() {
    stopPing();
    pingTimer = setInterval(() => {
      if (ws && ws.readyState === WebSocket.OPEN) {
        try {
          ws.send(JSON.stringify({ type: 'PING' }));
        } catch {
          // Ignore send errors
        }
      }
    }, 20000);
  }

  function flushQueue() {
    while (pendingQueue.length > 0 && ws && ws.readyState === WebSocket.OPEN) {
      const payload = pendingQueue.shift();
      try {
        ws.send(JSON.stringify(payload));
      } catch {
        pendingQueue.unshift(payload);
        break;
      }
    }
  }

  function scheduleReconnect() {
    if (intentionallyClosed || reconnectTimer) return;
    const delay = Math.min(500 * Math.pow(1.6, retryAttempt), 6000);
    retryAttempt++;
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      connect();
    }, delay);
  }

  function connect() {
    if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    intentionallyClosed = false;

    let socket;
    try {
      socket = new WebSocket(buildWsUrl());
    } catch {
      connected = false;
      onConnectionChange?.(false);
      scheduleReconnect();
      return;
    }

    ws = socket;

    socket.addEventListener('open', () => {
      if (ws !== socket) return;
      connected = true;
      retryAttempt = 0;
      onConnectionChange?.(true);
      startPing();
      flushQueue();
    });

    socket.addEventListener('message', (event) => {
      if (ws !== socket) return;
      let msg;
      try {
        msg = JSON.parse(event.data);
      } catch {
        return;
      }
      if (!msg || typeof msg.type !== 'string') return;
      if (msg.type === 'PONG') return;

      if (msg.type === 'WELCOME' && msg.sessionId) {
        saveSessionId(msg.sessionId);
      }

      if (msg.room) {
        currentRoom = msg.room;
      } else if (msg.type === 'ROOM_LEFT' || (msg.type === 'ROOM_ERROR' && msg.error === 'kicked')) {
        currentRoom = null;
      }

      onMessage?.(msg);
    });

    socket.addEventListener('close', () => {
      if (ws !== socket) return;
      ws = null;
      connected = false;
      stopPing();
      onConnectionChange?.(false);
      scheduleReconnect();
    });

    socket.addEventListener('error', () => {
      // 'close' event always follows and triggers reconnect
    });
  }

  function send(msg) {
    if (!ws || ws.readyState === WebSocket.CLOSED) {
      connect();
    }
    if (ws && ws.readyState === WebSocket.OPEN) {
      try {
        ws.send(JSON.stringify(msg));
        return true;
      } catch {
        pendingQueue.push(msg);
        return false;
      }
    }
    pendingQueue.push(msg);
    return false;
  }

  return {
    connect,
    isConnected: () => connected,
    getSessionId: () => sessionId,
    getRoom: () => currentRoom,
    getCode: () => currentRoom?.code || '',
    getPeerCount: () => currentRoom?.onlineCount || 1,

    createRoom({ name, avatar, format, totalRounds }) {
      send({
        type: 'ROOM_CREATE',
        name,
        avatar,
        format,
        totalRounds,
      });
    },

    joinRoom({ code, name, avatar }) {
      const clean = normalizeRoomCode(code);
      send({
        type: 'ROOM_JOIN',
        code: clean,
        name,
        avatar,
      });
    },

    leaveRoom() {
      currentRoom = null;
      send({ type: 'ROOM_LEAVE' });
    },

    addLocalPlayer(name) {
      send({ type: 'LOBBY_ADD_LOCAL', name });
    },

    updatePlayer(slotIdx, updates) {
      send({ type: 'LOBBY_UPDATE_PLAYER', slotIdx, ...updates });
    },

    removePlayer(slotIdx) {
      send({ type: 'LOBBY_REMOVE_PLAYER', slotIdx });
    },

    updateSettings({ format, totalRounds }) {
      send({ type: 'LOBBY_SETTINGS', format, totalRounds });
    },

    rerollCode() {
      send({ type: 'LOBBY_REROLL_CODE' });
    },

    startMatch() {
      send({ type: 'MATCH_START' });
    },

    returnToLobby() {
      send({ type: 'RETURN_TO_LOBBY' });
    },

    turnReady() {
      send({ type: 'TURN_READY' });
    },

    turnPeek() {
      send({ type: 'TURN_PEEK' });
    },

    tapPad(color) {
      send({ type: 'PAD_TAP', color });
    },

    sabotageColor(color) {
      send({ type: 'SABOTAGE_COLOR', color });
    },

    sabotageTrap(color) {
      send({ type: 'SABOTAGE_TRAP', color });
    },

    sabotageSkip() {
      send({ type: 'SABOTAGE_SKIP' });
    },

    disconnect() {
      intentionallyClosed = true;
      stopPing();
      if (reconnectTimer) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
      if (ws) {
        try {
          ws.close();
        } catch {
          // Ignore close errors
        }
        ws = null;
      }
    },
  };
}
