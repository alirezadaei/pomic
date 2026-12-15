import { normalizeRoomCode } from './config.js';

/**
 * Coordinates 4-character Room / Match Codes:
 * 1. Deterministic sequence seeding across any device using the same code.
 * 2. Real-time multi-tab sync via BroadcastChannel when opened in multiple browser tabs.
 */
export function createRoomSync({ onPeerEvent }) {
  const peerId = `peer_${Math.random().toString(36).slice(2, 9)}`;
  let currentCode = '';
  let channel = null;
  const knownPeers = new Set();

  function disconnect() {
    if (channel) {
      try {
        channel.postMessage({ type: 'PEER_LEAVE', peerId });
        channel.close();
      } catch {
        // Ignore close errors
      }
      channel = null;
    }
    knownPeers.clear();
  }

  function connect(rawCode) {
    const clean = normalizeRoomCode(rawCode);
    if (!clean) return '';

    if (clean === currentCode && channel) {
      return currentCode;
    }

    disconnect();
    currentCode = clean;

    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel(`pomic_room_${currentCode}`);
      channel.addEventListener('message', (event) => {
        const msg = event.data;
        if (!msg || msg.peerId === peerId) return;

        if (msg.type === 'PEER_LEAVE') {
          knownPeers.delete(msg.peerId);
          onPeerEvent?.({
            type: 'PEERS_CHANGED',
            peerCount: knownPeers.size + 1,
          });
          return;
        }

        knownPeers.add(msg.peerId);

        if (msg.type === 'PEER_HELLO') {
          broadcast('PEER_ACK', {});
          onPeerEvent?.({
            type: 'PEER_HELLO',
            peerId: msg.peerId,
            peerCount: knownPeers.size + 1,
          });
          return;
        }

        if (msg.type === 'PEER_ACK') {
          onPeerEvent?.({
            type: 'PEERS_CHANGED',
            peerCount: knownPeers.size + 1,
          });
          return;
        }

        onPeerEvent?.({
          ...msg,
          peerCount: knownPeers.size + 1,
        });
      });

      broadcast('PEER_HELLO', {});
    }

    return currentCode;
  }

  function broadcast(type, payload = {}) {
    if (!channel) return;
    try {
      channel.postMessage({
        type,
        peerId,
        code: currentCode,
        payload,
      });
    } catch {
      // Ignore broadcast errors
    }
  }

  return {
    getPeerId: () => peerId,
    getCode: () => currentCode,
    getPeerCount: () => knownPeers.size + 1,
    connect,
    broadcast,
    disconnect,
  };
}
