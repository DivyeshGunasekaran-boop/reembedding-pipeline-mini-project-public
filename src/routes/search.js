import express from 'express';
import { db } from '../infra.js';
import { embed } from '../embed.js';

const router = express.Router();

router.get('/', async (req, res) => {
  const q = (req.query.q || '').trim();
  const limit = Math.min(Number(req.query.limit) || 10, 50);
  if (!q) return res.status(400).json({ error: 'q is required' });

  const t0 = performance.now();

  const searchCol = process.env.EMBEDDING_VERSION === 'v2' ? 'embedding_v2' : 'embedding';

  const queryVec = await embed(q);
  const { rows } = await db.query(
    `SELECT id, text, 1 - (${searchCol} <=> $1::vector) AS similarity
     FROM posts_embeddings
     ORDER BY ${searchCol} <=> $1::vector
     LIMIT $2`,
    [JSON.stringify(queryVec), limit]
  );

  res.json({ results: rows, latencyMs: Math.round(performance.now() - t0) });
});

export default router;
