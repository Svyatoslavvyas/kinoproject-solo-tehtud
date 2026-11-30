import express from 'express';
import prisma from '../prismaClient.js';
import { authenticateToken, requireAdmin } from '../middleware/auth.js';

const router = express.Router();
export default router;

// Поля, которые разрешено создавать/обновлять через API
const validFields = {
  title: 'string',
  description: 'string',
  durationMin: 'number',
  basePrice: 'number',
  posterSmall: 'string',
  banner: 'string',
  trailer: 'string',
  genre: 'string',
  length: 'string',
  language: 'string',
  originalTitle: 'string',
  rating: 'number',
  ageRating: 'string',
  director: 'string',
  cast: 'string',
  status: 'string'
};

function buildCleanData(body) {
  const cleanData = {};

  for (const field in validFields) {
    if (body[field] !== undefined) {
      if (typeof body[field] !== validFields[field]) {
        throw new Error(
          `Invalid type for field ${field}, should be ${validFields[field]}.`
        );
      }
      cleanData[field] = body[field];
    }
  }

  return cleanData;
}

function addAverageRating(movie) {
  if (!movie.reviews || movie.reviews.length === 0) {
    return { ...movie, averageRating: Number(movie.rating) || 0, reviewCount: 0 };
  }
  const sum = movie.reviews.reduce((total, review) => total + Number(review.rating), 0);
  const averageRating = Number((sum / movie.reviews.length).toFixed(1));
  return { ...movie, rating: averageRating, averageRating, reviewCount: movie.reviews.length };
}

// GET /movies – список всех фильмов
router.get('/', async function (req, res) {
  try {
    const { genre, search, status } = req.query;
    const movies = await prisma.movie.findMany({
      where: {
        ...(genre ? { genre: { contains: String(genre) } } : {}),
        ...(status ? { status: String(status) } : {}),
        ...(search ? { OR: [
          { title: { contains: String(search) } },
          { description: { contains: String(search) } }
        ] } : {})
      },
      include: { genres: { include: { genre: true } }, reviews: true },
      orderBy: { title: 'asc' }
    });
    res.json(movies.map(addAverageRating));
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Failed to fetch movies' });
  }
});

// GET /movies/:id – один фильм по id
router.get('/:id', async function (req, res) {
  const id = Number.parseInt(req.params.id, 10);
  if (Number.isNaN(id)) {
    return res.status(400).json({ error: 'Invalid movie id' });
  }

  try {
    const movie = await prisma.movie.findUnique({
      where: { id },
      include: {
        genres: { include: { genre: true } },
        reviews: { include: { user: { select: { name: true } } } },
        showtimes: { include: { room: { include: { cinema: true } } }, orderBy: { startsAt: 'asc' } }
      }
    });

    if (!movie) {
      return res.status(404).json({ error: 'Movie not found' });
    }

    res.json(addAverageRating(movie));
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Failed to fetch movie' });
  }
});

// POST /movies – создание фильма
router.post('/', authenticateToken, requireAdmin, async function (req, res) {
  let cleanData;
  try {
    cleanData = buildCleanData(req.body);
  } catch (e) {
    return res.status(400).json({ error: e.message });
  }

  try {
    const newMovie = await prisma.movie.create({
      data: cleanData
    });
    res.status(201).json(newMovie);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Failed to create movie' });
  }
});

// PUT /movies/:id – полное обновление фильма
router.put('/:id', authenticateToken, requireAdmin, async function (req, res) {
  const id = Number.parseInt(req.params.id, 10);
  if (Number.isNaN(id)) {
    return res.status(400).json({ error: 'Invalid movie id' });
  }

  let cleanData;
  try {
    cleanData = buildCleanData(req.body);
  } catch (e) {
    return res.status(400).json({ error: e.message });
  }

  try {
    const updated = await prisma.movie.update({
      where: { id },
      data: cleanData
    });

    res.json(updated);
  } catch (e) {
    console.error(e);
    if (e.code === 'P2025') {
      // Prisma "record not found"
      return res.status(404).json({ error: 'Movie not found' });
    }
    res.status(500).json({ error: 'Failed to update movie' });
  }
});

// DELETE /movies/:id – удаление фильма
router.delete('/:id', authenticateToken, requireAdmin, async function (req, res) {
  const id = Number.parseInt(req.params.id, 10);
  if (Number.isNaN(id)) {
    return res.status(400).json({ error: 'Invalid movie id' });
  }

  try {
    await prisma.movie.delete({
      where: { id }
    });

    res.status(204).send();
  } catch (e) {
    console.error(e);
    if (e.code === 'P2025') {
      return res.status(404).json({ error: 'Movie not found' });
    }
    if (e.code === 'P2003' || e.code === 'P2014') {
      return res.status(409).json({ error: 'Cannot delete a movie linked to scheduled showtimes' });
    }
    res.status(500).json({ error: 'Failed to delete movie' });
  }
});