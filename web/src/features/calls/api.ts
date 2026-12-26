import { baseApi } from '@/shared/api/base-api';
import type { CallPeer } from '@/shared/lib/between-features';

export type Call = {
  id: string;
  peer: CallPeer;
  // started by this person
  own: boolean;
  video: boolean;
  state: 'ringing' | 'answered' | 'ended';
  end?: 'missed' | 'declined' | 'over';
  // how the browsers of the two want to be reached
  offer: string;
  answer: string | null;
};

export const callsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    startCall: build.mutation<Call, { username: string; video: boolean; offer: string }>({
      query: (body) => ({ url: 'calls', method: 'POST', body }),
    }),
    // the server knows by this question that the tab is still there
    getCall: build.query<Call, string>({ query: (id) => `calls/${id}`, keepUnusedDataFor: 0, extraOptions: { quiet: true } }),
    answerCall: build.mutation<null, { id: string; answer: string }>({
      query: ({ id, answer }) => ({ url: `calls/${id}/answer`, method: 'POST', body: { answer } }),
    }),
    // it is sent from a closing tab too; when it is lost, the server ends a call that nobody asks about
    leaveCall: build.mutation<null, string>({
      query: (id) => ({ url: `calls/${id}`, method: 'DELETE', keepalive: true }),
      extraOptions: { quiet: true },
    }),
  }),
});

export const { useAnswerCallMutation, useLeaveCallMutation, useStartCallMutation } = callsApi;
