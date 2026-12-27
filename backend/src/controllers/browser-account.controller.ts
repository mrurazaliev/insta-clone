import type { RequestHandler } from 'express';
import { sendAccount } from '../lib/sendAccount.js';
import { readOtherSessionTokens, setOtherSessionCookie, setSessionCookie } from '../lib/sessionCookie.js';
import { addressOf, type Limits } from '../middlewares/limits.js';
import { checkPassword } from '../services/auth.service.js';
import { addBrowserAccount, readBrowserSessions, removeBrowserAccount, switchBrowserAccount } from '../services/browser-session.service.js';
import { avatarLink } from '../services/file.service.js';
import { loginSchema, switchAccountSchema, username } from '../validation/auth.schema.js';
import { parse } from '../validation/parse.js';

export const getBrowserAccounts: RequestHandler = async (req, res) => {
  const sessions = await readBrowserSessions(req.sessionToken!, readOtherSessionTokens(req));
  const accounts = await Promise.all(sessions.map(async ({ token, account }) => ({
    username: account.username,
    avatar: await avatarLink(account.avatarKey),
    current: token === req.sessionToken,
  })));
  setOtherSessionCookie(res, sessions.slice(1).map((session) => session.token));
  res.json({ accounts });
};

export const postBrowserAccount = (limits: Limits): RequestHandler => async (req, res) => {
  const account = await checkPassword(parse(loginSchema, req.body), addressOf(req), limits);
  const { token, others } = await addBrowserAccount(account, req.sessionToken!, readOtherSessionTokens(req));
  setSessionCookie(res, token);
  setOtherSessionCookie(res, others);
  sendAccount(res, account);
};

export const switchAccount: RequestHandler = async (req, res) => {
  const { username } = parse(switchAccountSchema, req.body);
  const { token, account, others } = await switchBrowserAccount(username, req.sessionToken!, readOtherSessionTokens(req));
  setSessionCookie(res, token);
  setOtherSessionCookie(res, others);
  sendAccount(res, account);
};

export const deleteBrowserAccount: RequestHandler = async (req, res) => {
  const target = parse(username, req.params.username);
  const others = await removeBrowserAccount(target, req.sessionToken!, readOtherSessionTokens(req));
  setOtherSessionCookie(res, others);
  res.status(204).end();
};
