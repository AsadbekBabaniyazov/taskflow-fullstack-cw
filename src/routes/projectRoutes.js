const express = require('express');
const { body, param, validationResult } = require('express-validator');
const db = require('../config/db');
const auth = require('../middleware/authMiddleware');
const router = express.Router();
router.use(auth);

router.get('/', async (req, res, next) => {
  try {
    const result = await db.query(
      'SELECT p.*, COUNT(t.id)::int AS task_count FROM projects p LEFT JOIN tasks t ON p.id = t.project_id WHERE p.owner_id = $1 GROUP BY p.id ORDER BY p.created_at DESC',
      [req.user.id]
    );
    res.json(result.rows);
  } catch (err) { next(err); }
});

router.post('/', [body('title').trim().isLength({ min: 1, max: 100 }).escape(), body('description').optional().trim().escape()], async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
  try {
    const result = await db.query('INSERT INTO projects (title, description, owner_id) VALUES ($1, $2, $3) RETURNING *', [req.body.title, req.body.description || '', req.user.id]);
    res.status(201).json(result.rows[0]);
  } catch (err) { next(err); }
});

router.put('/:id', [param('id').isInt(), body('title').trim().isLength({ min: 1, max: 100 }).escape(), body('description').optional().trim().escape()], async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
  try {
    const result = await db.query('UPDATE projects SET title = $1, description = $2 WHERE id = $3 AND owner_id = $4 RETURNING *', [req.body.title, req.body.description || '', req.params.id, req.user.id]);
    if (result.rows.length === 0) return res.status(404).json({ error: 'Project not found.' });
    res.json(result.rows[0]);
  } catch (err) { next(err); }
});

router.delete('/:id', [param('id').isInt()], async (req, res, next) => {
  try {
    const result = await db.query('DELETE FROM projects WHERE id = $1 AND owner_id = $2 RETURNING id', [req.params.id, req.user.id]);
    if (result.rows.length === 0) return res.status(404).json({ error: 'Project not found.' });
    res.json({ message: 'Deleted' });
  } catch (err) { next(err); }
});

module.exports = router;
