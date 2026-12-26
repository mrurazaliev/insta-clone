import { Router } from 'express';
import { deleteCommentLike, putCommentLike } from '../controllers/commentLike.controller.js';
import { getAnswers, getComments, postComment, removeComment } from '../controllers/postComment.controller.js';
import { deleteLike, putLike } from '../controllers/postLike.controller.js';
import { deleteRepost, putRepost } from '../controllers/repost.controller.js';
import { deleteSave, putSave } from '../controllers/save.controller.js';
import type { Limits } from '../middlewares/limits.js';

// Likes and comments of posts. They count together with those of Stories (R-062).
export function reactionRouter({ likesPerAddress, likesPerAccount, commentsPerAddress, commentsPerAccount }: Limits) {
  const router = Router();

  router
    .route('/:id/like') // PUT and DELETE /api/posts/:id/like
    .all(likesPerAddress, likesPerAccount)
    .put(putLike)
    .delete(deleteLike);

  router
    .route('/:id/repost') // PUT and DELETE /api/posts/:id/repost
    .all(likesPerAddress, likesPerAccount)
    .put(putRepost)
    .delete(deleteRepost);

  router
    .route('/:id/save') // PUT and DELETE /api/posts/:id/save
    .all(likesPerAddress, likesPerAccount)
    .put(putSave)
    .delete(deleteSave);

  router.get('/:id/comments', getComments); // GET /api/posts/:id/comments?after=…
  router.post('/:id/comments', commentsPerAddress, commentsPerAccount, postComment); // POST /api/posts/:id/comments
  router.delete('/:id/comments/:commentId', removeComment); // DELETE /api/posts/:id/comments/:commentId

  router.get('/:id/comments/:commentId/answers', getAnswers); // GET /api/posts/:id/comments/:commentId/answers?after=…
  router
    .route('/:id/comments/:commentId/like') // PUT and DELETE /api/posts/:id/comments/:commentId/like
    .all(likesPerAddress, likesPerAccount)
    .put(putCommentLike)
    .delete(deleteCommentLike);

  return router;
}
