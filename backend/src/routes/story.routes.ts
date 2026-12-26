import { Router } from 'express';
import { deleteStory, getLinks, getStories, postStory } from '../controllers/story.controller.js';
import { getComments, postComment, removeComment } from '../controllers/storyComment.controller.js';
import { deleteLike, getViewers, putLike, putView } from '../controllers/storyView.controller.js';
import type { Limits } from '../middlewares/limits.js';

export function storyRouter({ likesPerAddress, likesPerAccount, commentsPerAddress, commentsPerAccount }: Limits) {
  const router = Router();

  router.post('/', postStory); // POST /api/stories
  router.get('/', getStories); // GET /api/stories?author=…
  router.delete('/:id', deleteStory); // DELETE /api/stories/:id
  router.get('/:id/links', getLinks); // GET /api/stories/:id/links

  router.put('/:id/view', putView); // PUT /api/stories/:id/view
  router.get('/:id/viewers', getViewers); // GET /api/stories/:id/viewers?after=…
  router
    .route('/:id/like') // PUT and DELETE /api/stories/:id/like
    .all(likesPerAddress, likesPerAccount)
    .put(putLike)
    .delete(deleteLike);

  router.get('/:id/comments', getComments); // GET /api/stories/:id/comments?after=…
  router.post('/:id/comments', commentsPerAddress, commentsPerAccount, postComment); // POST /api/stories/:id/comments
  router.delete('/:id/comments/:commentId', removeComment); // DELETE /api/stories/:id/comments/:commentId

  return router;
}
