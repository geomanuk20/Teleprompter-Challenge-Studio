import { Router } from 'express';
import { scriptsStore } from '../db/store.js';

const router = Router();

router.get('/', async (req, res, next) => {
  try {
    const { language, category } = req.query;
    const filter = {};
    if (language) filter.language = language;
    if (category) filter.category = category;
    const scripts = await scriptsStore.list(filter);
    res.json(scripts);
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const script = await scriptsStore.getById(req.params.id);
    if (!script) return res.status(404).json({ error: 'Script not found' });
    res.json(script);
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const { title, category, language, content, estimatedWpm, author, tags } = req.body;
    if (!title?.trim() || !content?.trim()) {
      return res.status(400).json({ error: 'Title and content are required.' });
    }
    const created = await scriptsStore.create({
      title: title.trim(),
      category: category || 'Breaking News',
      language: language || 'en',
      content,
      estimatedWpm: Number(estimatedWpm) || 130,
      author: author || 'Newsroom Desk',
      tags: Array.isArray(tags) ? tags : [],
    });
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const updated = await scriptsStore.update(req.params.id, req.body);
    if (!updated) return res.status(404).json({ error: 'Script not found' });
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const removed = await scriptsStore.remove(req.params.id);
    if (!removed) return res.status(404).json({ error: 'Script not found' });
    res.json({ deleted: true, id: req.params.id });
  } catch (err) {
    next(err);
  }
});

export default router;
