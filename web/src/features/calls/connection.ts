// The two browsers talk to each other directly (ADR-0018). A server that passes the sound on is added here.
const iceServers = [{ urls: 'stun:stun.l.google.com:19302' }];
// with the 3 seconds between two questions about news it has to stay under the 5 of 028-AC1
const longestSearch = 1000;

export const canCall = () => !!navigator.mediaDevices?.getUserMedia && typeof RTCPeerConnection !== 'undefined';

type Listeners = { onRemote: (stream: MediaStream) => void; onConnected: () => void; onLost: () => void };

export function createConnection(local: MediaStream, { onRemote, onConnected, onLost }: Listeners) {
  const connection = new RTCPeerConnection({ iceServers });
  for (const track of local.getTracks()) connection.addTrack(track, local);
  connection.ontrack = ({ streams }) => onRemote(streams[0]!);
  connection.onconnectionstatechange = () => {
    if (connection.connectionState === 'connected') onConnected();
    if (connection.connectionState === 'disconnected' || connection.connectionState === 'failed') onLost();
  };

  // The description goes in one piece, with the addresses of this browser that were found in 2 seconds.
  const describe = async () => {
    await connection.setLocalDescription();
    await new Promise<void>((resolve) => {
      const check = () => connection.iceGatheringState === 'complete' && resolve();
      connection.onicegatheringstatechange = check;
      setTimeout(resolve, longestSearch);
      check();
    });
    return connection.localDescription!.sdp;
  };

  return {
    offer: describe,
    answer: async (sdp: string) => {
      await connection.setRemoteDescription({ type: 'offer', sdp });
      return describe();
    },
    accept: (sdp: string) => connection.setRemoteDescription({ type: 'answer', sdp }),
    close: () => connection.close(),
  };
}
