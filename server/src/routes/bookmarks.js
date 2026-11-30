import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';
import {
  createBookmark, listBookmarks, findBookmark, findBookmarkByRef, updateBookmark, deleteBookmark, listTags,
} from '../models/bookmarkModel.js';
import { HttpError } from '../utils/http.js';

const router = Router();
router.use(requireAuth);

const idParams = z.object({ id: z.coerce.number().int().positive() });

const tagsSchema = z
  .array(z.string().trim().toLowerCase().min(1).max(30).regex(/^[\p{L}\p{N} _-]+$/u, 'Tags may only contain letters, numbers, spaces, - and _'))
  .max(10, 'At most 10 tags')
  .transform(tags => [...new Set(tags)]);

const createSchema = z.object({
  ref: z.string().trim().min(1).max(300),
  title: z.string().trim().min(1).max(300),
  topic: z.string().trim().max(40).optional(),
  heExcerpt: z.string().max(5000).optional(),
  enExcerpt: z.string().max(5000).optional(),
  note: z.string().trim().max(5000).optional(),
  tags: tagsSchema.optional(),
});

const updateSchema = z.object({
  title: z.string().trim().min(1).max(300).optional(),
  note: z.string().trim().max(5000).nullable().optional(),
  tags: tagsSchema.optional(),
});

const listSchema = z.object({
  q: z.string().trim().max(100).optional(),
  tag: z.string().trim().toLowerCase().max(30).optional(),
  topic: z.string().trim().max(40).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});

// Strip HTML from excerpts before storing — they're displayed as plain text
const plain = s => s?.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 600);

router.get('/bookmarks', validate({ query: listSchema }), (req, res) => {
  res.json(listBookmarks(req.user.id, req.query));
});

router.get('/bookmarks/lookup', validate({ query: z.object({ ref: z.string().min(1) }) }), (req, res) => {
  res.json({ bookmark: findBookmarkByRef(req.user.id, req.query.ref) || null });
});

router.get('/tags', (req, res) => {
  res.json({ tags: listTags(req.user.id) });
});

router.post('/bookmarks', validate({ body: createSchema }), (req, res) => {
  if (findBookmarkByRef(req.user.id, req.body.ref)) throw HttpError.conflict('You already bookmarked this passage');
  const bookmark = createBookmark(req.user.id, {
    ...req.body,
    heExcerpt: plain(req.body.heExcerpt),
    enExcerpt: plain(req.body.enExcerpt),
  });
  res.status(201).json({ bookmark });
});

router.get('/bookmarks/:id', validate({ params: idParams }), (req, res) => {
  const b = findBookmark(req.user.id, req.params.id);
  if (!b) throw HttpError.notFound('Bookmark not found');
  res.json({ bookmark: b });
});

router.patch('/bookmarks/:id', validate({ params: idParams, body: updateSchema }), (req, res) => {
  const b = updateBookmark(req.user.id, req.params.id, req.body);
  if (!b) throw HttpError.notFound('Bookmark not found');
  res.json({ bookmark: b });
});

router.delete('/bookmarks/:id', validate({ params: idParams }), (req, res) => {
  if (!deleteBookmark(req.user.id, req.params.id)) throw HttpError.notFound('Bookmark not found');
  res.status(204).end();
});

export default router;
