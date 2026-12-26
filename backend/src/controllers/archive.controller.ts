import type { RequestHandler } from 'express';
import {
  eraseArchivedStory,
  erasePublication,
  readArchivePost,
  readArchivePosts,
  readArchiveReels,
  readArchiveStories,
  readArchiveStory,
  restorePublication,
} from '../services/archive.service.js';
import { parse } from '../validation/parse.js';
import { archiveListSchema } from '../validation/archive.schema.js';

const afterOf = (query: unknown) => parse(archiveListSchema, query).after;

export const getArchiveStories: RequestHandler = async (req, res) => {
  res.json(await readArchiveStories(req.account!.id, afterOf(req.query)));
};

export const getArchivePosts: RequestHandler = async (req, res) => {
  res.json(await readArchivePosts(req.account!.id, afterOf(req.query)));
};

export const getArchiveReels: RequestHandler = async (req, res) => {
  res.json(await readArchiveReels(req.account!.id, afterOf(req.query)));
};

export const getArchiveStory: RequestHandler<{ id: string }> = async (req, res) => {
  res.json(await readArchiveStory(req.account!.id, req.params.id));
};

export const getArchivePost: RequestHandler<{ id: string }> = async (req, res) => {
  res.json(await readArchivePost(req.account!.id, req.params.id, 'photo'));
};

export const getArchiveReel: RequestHandler<{ id: string }> = async (req, res) => {
  res.json(await readArchivePost(req.account!.id, req.params.id, 'video'));
};

export const postRestorePost: RequestHandler<{ id: string }> = async (req, res) => {
  await restorePublication(req.account!.id, req.params.id, 'photo');
  res.sendStatus(204);
};

export const postRestoreReel: RequestHandler<{ id: string }> = async (req, res) => {
  await restorePublication(req.account!.id, req.params.id, 'video');
  res.sendStatus(204);
};

export const deleteArchivePost: RequestHandler<{ id: string }> = async (req, res) => {
  await erasePublication(req.account!.id, req.params.id, 'photo');
  res.sendStatus(204);
};

export const deleteArchiveReel: RequestHandler<{ id: string }> = async (req, res) => {
  await erasePublication(req.account!.id, req.params.id, 'video');
  res.sendStatus(204);
};

export const deleteArchiveStory: RequestHandler<{ id: string }> = async (req, res) => {
  await eraseArchivedStory(req.account!.id, req.params.id);
  res.sendStatus(204);
};
