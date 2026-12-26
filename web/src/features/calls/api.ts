import { baseApi } from '@/shared/api/base-api';
import type { CallPeer } from '@/shared/lib/between-features';

// `offer` and `answer` are what the two browsers say about their sides of the connection (ADR-0018)
export type Call = {
  id: string;
  peer: CallPeer;
  own: boolean;
  video: boolean;
  state: 'ringing' | 'answered' | 'ended';
  end?: 'missed' | 'declined' | 'over';
  offer: string;
  answer: string | null;
};

export const callsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    startCall: build.mutation<Call, { username: string; video: boolean; offer: string }>({
      query: (body) => ({ url: 'calls', method: 'POST', body }),
    }),
    // asked again and again while there is a call, so a failed question is not repeated by itself
    getCall: build.query<Call, string>({ query: (id) => `calls/${id}`, keepUnusedDataFor: 0, extraOptions: { quiet: true } }),
    answerCall: build.mutation<null, { id: string; answer: string }>({
      query: ({ id, answer }) => ({ url: `calls/${id}/answer`, method: 'POST', body: { answer } }),
    }),
    // sent also by a page that is being closed; when it is lost, the server notices the silence itself
    endCall: build.mutation<null, string>({
      query: (id) => ({ url: `calls/${id}`, method: 'DELETE', keepalive: true }),
      extraOptions: { quiet: true },
    }),
  }),
});
