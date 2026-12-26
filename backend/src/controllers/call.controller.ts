import type { RequestHandler } from 'express';
import { answerCall, endCall, readCall, startCall } from '../services/call.service.js';
import { answerSchema, newCallSchema } from '../validation/call.schema.js';
import { parse } from '../validation/parse.js';

export const postCall: RequestHandler = async (req, res) => {
  const { call, isNew } = await startCall(req.account!.id, parse(newCallSchema, req.body));
  res.status(isNew ? 201 : 200).json(call);
};

export const getCall: RequestHandler<{ id: string }> = async (req, res) => {
  res.json(await readCall(req.account!.id, req.params.id));
};

export const postAnswer: RequestHandler<{ id: string }> = (req, res) => {
  answerCall(req.account!.id, req.params.id, parse(answerSchema, req.body).answer);
  res.status(204).end();
};

export const deleteCall: RequestHandler<{ id: string }> = async (req, res) => {
  await endCall(req.account!.id, req.params.id);
  res.status(204).end();
};
