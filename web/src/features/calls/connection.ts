import type { TextKey } from '@/shared/lib/i18n';

// Each browser learns its own address here. A server between them (TURN) is added to this list (ADR-0018).
const iceServers: RTCIceServer[] = [{ urls: 'stun:stun.l.google.com:19302' }];
// how long to look for one's own addresses
const gatheringTime = 2000;

// A cause that the person has to know, as a text of the site.
export class CallProblem extends Error {
  constructor(readonly text: TextKey) {
    super(text);
  }
}

async function openDevices(video: boolean) {
  // on a page without https there is no `mediaDevices` at all
  if (!window.RTCPeerConnection || !navigator.mediaDevices?.getUserMedia) throw new CallProblem('call.unsupported');
  try {
    return await navigator.mediaDevices.getUserMedia({ audio: true, video });
  } catch (error) {
    const isForbidden = ['NotAllowedError', 'SecurityError'].includes((error as Error).name);
    throw new CallProblem(isForbidden ? 'call.noAccess' : 'call.noDevice');
  }
}

// Takes the addresses out of a description, each with the number of its part.
function splitAddresses(sdp: string) {
  const addresses: RTCIceCandidateInit[] = [];
  let part = -1;
  const lines = sdp.split('\r\n').filter((line) => {
    if (line.startsWith('m=')) part++;
    if (line.startsWith('a=candidate:')) addresses.push({ candidate: line.slice(2), sdpMLineIndex: part });
    return !line.startsWith('a=candidate:') && line !== 'a=end-of-candidates';
  });
  return { rest: lines.join('\r\n'), addresses };
}

export type Connection = Awaited<ReturnType<typeof openConnection>>;

// One side of a conversation: the microphone, the camera and the way to the other browser.
export async function openConnection(video: boolean, onChange: () => void) {
  const local = await openDevices(video);
  const peer = new RTCPeerConnection({ iceServers });
  const remote = new MediaStream();
  for (const track of local.getTracks()) peer.addTrack(track, local);
  peer.ontrack = ({ track }) => remote.addTrack(track);
  peer.onconnectionstatechange = onChange;

  // The description goes to the other side in one piece, with every address that was found in time.
  const describe = async () => {
    await peer.setLocalDescription();
    if (peer.iceGatheringState !== 'complete') {
      await new Promise<void>((resolve) => {
        const timer = setTimeout(resolve, gatheringTime);
        peer.onicegatheringstatechange = () => {
          if (peer.iceGatheringState !== 'complete') return;
          clearTimeout(timer);
          resolve();
        };
      });
    }
    return peer.localDescription!.sdp;
  };

  let callerAddresses: RTCIceCandidateInit[] = [];

  return {
    local,
    remote,
    state: () => peer.connectionState,
    offer: describe,
    answer: async (offer: string) => {
      const { rest, addresses } = splitAddresses(offer);
      callerAddresses = addresses;
      await peer.setRemoteDescription({ type: 'offer', sdp: rest });
      return describe();
    },
    // Only when the server has taken this answer: a tab that was late, or a try that failed, must not reach
    // the caller's browser, which would then wait for it and not for the right one.
    reach: async () => {
      for (const address of callerAddresses) await peer.addIceCandidate(address).catch(() => {});
    },
    accept: (answer: string) => peer.setRemoteDescription({ type: 'answer', sdp: answer }),
    // a track that is off sends silence or a black picture
    turn: (kind: 'audio' | 'video', isOn: boolean) => {
      for (const track of local.getTracks()) if (track.kind === kind) track.enabled = isOn;
    },
    close: () => {
      peer.onconnectionstatechange = null;
      peer.close();
      for (const track of local.getTracks()) track.stop();
    },
  };
}
