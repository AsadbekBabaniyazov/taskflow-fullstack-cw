const express = require('express');
const { body, param, validationResult } = require('express-validator');
const db = require('../config/db');
const auth = require('../middleware/authMiddleware');
const router = express.Router();
router.use(auth);

router.get('/project/:projectId', [param('projectId').isInt()], async (req, res, next) => {
  try {
    const check = await db.query('SELECT id FROM projects WHERE id = $1 AND owner_id = $2', [req.params.projectId, req.user.id]);
    if (check.rows.length === 0) return res.status(404).json({ error: 'Project not found.' });
    const result = await db.query('SELECT * FROM tasks WHERE project_id = $1 ORDER BY created_at DESC', [req.params.projectId]);
    res.json(result.rows);
  } catch (err) { next(err); }
});

router.post('/', [
  body('project_id').isInt(),
  body('title').trim().isLength({ min: 1, max: 150 }).escape(),
  body('description').optional().trim().escape(),
  body('status').optional().isIn(['todo', 'in_progress', 'done']),
  body('priority').optional().isIn(['low', 'medium', 'high']),
  body('due_date').optional({ checkFalsy: true }).isISO8601(),
], async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
  const { project_id, title, description, status, priority, due_date } = req.body;
  try {
    const check = await db.query('SELECT id FROM projects WHERE id = $1 AND owner_id = $2', [project_id, req.user.id]);
    if (check.rows.length === 0) return res.status(403).json({ error: 'Unauthorized.' });
    const result = await db.query(
      'INSERT INTO tasks (project_id, title, description, status, priority, due_date) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *',
      [project_id, title, description || '', status || 'todo', priority || 'medium', due_date || null]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) { next(err); }
});

router.put('/:id', [
  param('id').isInt(),
  body('title').optional().trim().isLength({ min: 1, max: 150 }).escape(),
  body('description').optional().trim().escape(),
  body('status').optional().isIn(['todo', 'in_progress', 'done']),
  body('priority').optional().isIn(['low', 'medium', 'high']),
  body('due_date').optional({ checkFalsy: true }).isISO8601(),
], async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
  try {
    const existing = await db.query('SELECT t.* FROM tasks t JOIN projects p ON t.project_id = p.id WHERE t.id = $1 AND p.owner_id = $2', [req.params.id, req.user.id]);
    if (existing.rows.length === 0) return res.status(404).json({ error: 'Task not found.' });
    const cur = existing.rows[0];
    const updated = await db.query(
      'UPDATE tasks SET title=$1, description=$2, status=$3, priority=$4, due_date=$5, updated_at=CURRENT_TIMESTAMP WHERE id=$6 RETURNING *',
      [
        req.body.title ?? cur.title,
        req.body.description ?? cur.description,
        req.body.status ?? cur.status,
        req.body.priority ?? cur.priority,
        req.body.due_date !== undefined ? req.body.due_date || null : cur.due_date,
        req.params.id,
      ]
    );
    res.json(updated.rows[0]);
  } catch (err) { next(err); }
});

router.delete('/:id', [param('id').isInt()], async (req, res, next) => {
  try {
    const result = await db.query('DELETE FROM tasks t USING projects p WHERE t.project_id = p.id AND t.id = $1 AND p.owner_id = $2 RETURNING t.id', [req.params.id, req.user.id]);
    if (result.rows.length === 0) return res.status(404).json({ error: 'Task not found.' });
    res.json({ message: 'Deleted' });
  } catch (err) { next(err); }
});

router.get('/:id/comments', [param('id').isInt()], async (req, res, next) => {
  try {
    const result = await db.query('SELECT c.id, c.content, c.created_at, u.username FROM comments c JOIN users u ON c.user_id = u.id WHERE c.task_id = $1 ORDER BY c.created_at ASC', [req.params.id]);
    res.json(result.rows);
  } catch (err) { next(err); }
});

router.post('/:id/comments', [param('id').isInt(), body('content').trim().isLength({ min: 1, max: 1000 }).escape()], async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
  try {
    const result = await db.query('INSERT INTO comments (task_id, user_id, content) VALUES ($1, $2, $3) RETURNING *', [req.params.id, req.user.id, req.body.content]);
    res.status(201).json({ ...result.rows[0], username: req.user.username });
  } catch (err) { next(err); }
});

module.exports = router;
