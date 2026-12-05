import { Router } from 'express';
import { candidatesStore } from '../db/store.js';

const router = Router();

router.get('/', async (req, res, next) => {
  try {
    const candidates = await candidatesStore.list();
    res.json(candidates);
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const { name, email, phone, preferredLanguage, experienceLevel, notes } = req.body;
    if (!name?.trim()) {
      return res.status(400).json({ error: 'Candidate name is required.' });
    }
    const created = await candidatesStore.create({
      name: name.trim(),
      email: email || '',
      phone: phone || '',
      preferredLanguage: preferredLanguage || 'ml',
      experienceLevel: experienceLevel || 'Intermediate',
      notes: notes || '',
    });
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const updated = await candidatesStore.update(req.params.id, req.body);
    if (!updated) return res.status(404).json({ error: 'Candidate not found' });
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const removed = await candidatesStore.remove(req.params.id);
    if (!removed) return res.status(404).json({ error: 'Candidate not found' });
    res.json({ deleted: true, id: req.params.id });
  } catch (err) {
    next(err);
  }
});

export default router;
