import express from 'express';
import { errorHandler, notFound } from './middlewares/errors.js';
import { createLimits } from './middlewares/limits.js';
import { requestLogger } from './middlewares/logger.js';
import { onlySite } from './middlewares/onlySite.js';
import { requireAccount } from './middlewares/requireAccount.js';
import { sameSite } from './middlewares/sameSite.js';
import accountRouter from './routes/account.routes.js';
import archiveRouter from './routes/archive.routes.js';
import activityRouter from './routes/activity.routes.js';
import highlightRouter from './routes/highlight.routes.js';
import problemRouter from './routes/problem.routes.js';
import { closedAuthRouter, openAuthRouter } from './routes/auth.routes.js';
import avatarRouter from './routes/avatar.routes.js';
import { callRouter } from './routes/call.routes.js';
import { chatRouter } from './routes/chat.routes.js';
import chatPhotoRouter from './routes/chatPhoto.routes.js';
import chatVoiceRouter from './routes/chatVoice.routes.js';
import feedRouter from './routes/feed.routes.js';
import followRouter from './routes/follow.routes.js';
import healthRouter from './routes/health.routes.js';
import { messageRouter } from './routes/message.routes.js';
import { noteRouter, songRouter } from './routes/note.routes.js';
import profileRouter from './routes/profile.routes.js';
import photoRouter from './routes/photo.routes.js';
import postRouter from './routes/post.routes.js';
import { reactionRouter } from './routes/reaction.routes.js';
import exploreRouter from './routes/explore.routes.js';
import searchRouter from './routes/search.routes.js';
import reelRouter from './routes/reel.routes.js';
import reelFileRouter from './routes/reelFile.routes.js';
import { storyRouter } from './routes/story.routes.js';
import storyFileRouter from './routes/storyFile.routes.js';
import trayRouter from './routes/tray.routes.js';
import usernameRouter from './routes/username.routes.js';
import recommendationRouter from './routes/recommendation.routes.js';
import { reportRouter } from './routes/report.routes.js';
import savedRouter from './routes/saved.routes.js';
import closeFriendRouter from './routes/closeFriend.routes.js';
import notificationRouter from './routes/notification.routes.js';
import { instantPhotoRouter, instantRouter } from './routes/instant.routes.js';

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  // how many proxies in front of us add the visitor's address (ADR-0007)
  app.set('trust proxy', Number(process.env.TRUST_PROXY) || 0);
  const limits = createLimits();

  app.use(requestLogger);
  // answers depend on who asks, so nothing is kept
  app.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  app.use(onlySite);
  // open to everybody, so it must not count as anybody's request: past the site any address can be written
  app.use('/api/health', healthRouter);
  app.use(limits.requestsPerAddress);
  app.use(sameSite);
  // the only bodies that are not JSON, so they stand before the parser and ask for login themselves
  app.use('/api/photos', requireAccount, limits.requestsPerAccount, photoRouter);
  app.use('/api/story-files', requireAccount, limits.requestsPerAccount, storyFileRouter);
  app.use('/api/chat-photos', requireAccount, limits.requestsPerAccount, chatPhotoRouter);
  app.use('/api/chat-voices', requireAccount, limits.requestsPerAccount, chatVoiceRouter);
  app.use('/api/avatar', requireAccount, limits.requestsPerAccount, avatarRouter);
  app.use('/api/reel-files', requireAccount, limits.requestsPerAccount, reelFileRouter);
  app.use('/api/instant-photos', requireAccount, limits.requestsPerAccount, instantPhotoRouter);
  // every other body is JSON and at most 100 KB, whatever the request calls it
  app.use(express.json({ limit: '100kb', type: () => true }));

  app.use('/api/auth', openAuthRouter(limits));

  // everything below needs login: a new route is closed unless it is put above (ADR-0006)
  app.use(requireAccount);
  app.use(limits.requestsPerAccount);
  app.use('/api/auth', closedAuthRouter(limits));
  app.use('/api/account', accountRouter);
  app.use('/api/profiles', profileRouter);
  app.use('/api', followRouter);
  app.use('/api/feed', feedRouter);
  app.use('/api/posts', postRouter);
  app.use('/api/posts', reactionRouter(limits));
  app.use('/api/posts', reportRouter(limits));
  app.use('/api/explore', exploreRouter);
  app.use('/api/search', searchRouter);
  app.use('/api/reels', reelRouter);
  app.use('/api/stories', storyRouter(limits));
  app.use('/api/tray', trayRouter);
  app.use('/api/usernames', usernameRouter);
  app.use('/api/recommendations', recommendationRouter);
  app.use('/api/saved', savedRouter);
  app.use('/api/chats', chatRouter(limits));
  app.use('/api/messages', messageRouter(limits));
  app.use('/api/calls', callRouter(limits));
  app.use('/api/close-friends', closeFriendRouter);
  app.use('/api/instants', instantRouter);
  app.use('/api/notes', noteRouter(limits));
  app.use('/api/songs', songRouter);
  app.use('/api/notifications', notificationRouter);
  app.use('/api/archive', archiveRouter);
  app.use('/api/highlights', highlightRouter);
  app.use('/api/activity', activityRouter);
  app.use('/api/problems', problemRouter);

  // These two must come AFTER all routes
  app.use(notFound);
  app.use(errorHandler);

  return app;
}
