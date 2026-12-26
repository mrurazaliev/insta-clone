import type { RequestHandler } from 'express';
import {
  readArchivePost,
  readArchivePosts,
  readArchiveReels,
  readArchiveStories,
  readArchiveStory,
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
