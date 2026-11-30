import express from 'express';
import prisma from '../prismaClient.js';
import { authenticateToken, requireAdmin } from '../middleware/auth.js';

const router = express.Router();

const PAYMENT_HOLD_MINUTES = 15;
const pendingExpiry = () => new Date(Date.now() - PAYMENT_HOLD_MINUTES * 60 * 1000);
const serialize = (value) => JSON.parse(JSON.stringify(value, (_, item) =>
  typeof item === 'bigint' ? item.toString() : item
));

router.get('/cinemas', async (req, res) => {
  const { city, search } = req.query;
  try {
    const cinemas = await prisma.cinema.findMany({
      where: {
        ...(city ? { city: { contains: String(city) } } : {}),
        ...(search ? { name: { contains: String(search) } } : {})
      },
      include: { rooms: { include: { seats: true } } },
      orderBy: { name: 'asc' }
    });
    res.json(serialize(cinemas));
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch cinemas' });
  }
});

router.get('/cinemas/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid cinema id' });
  const cinema = await prisma.cinema.findUnique({
    where: { id },
    include: {
      rooms: { include: { seats: true, showtimes: { include: { movie: true }, orderBy: { startsAt: 'asc' } } } }
    }
  });
  if (!cinema) return res.status(404).json({ error: 'Cinema not found' });
  res.json(serialize(cinema));
});

router.post('/cinemas/:id/rooms', authenticateToken, requireAdmin, async (req, res) => {
  const cinemaId = Number(req.params.id);
  const { name, capacity, formats } = req.body;
  const seatCapacity = Number(capacity);
  if (!Number.isInteger(cinemaId) || !name || !Number.isInteger(seatCapacity) || seatCapacity < 1 || seatCapacity > 500) {
    return res.status(400).json({ error: 'Valid room name and capacity (1-500) are required' });
  }
  const cinema = await prisma.cinema.findUnique({ where: { id: cinemaId } });
  if (!cinema) return res.status(404).json({ error: 'Cinema not found' });
  const rowCount = Math.ceil(seatCapacity / 10);
  const room = await prisma.room.create({
    data: {
      cinemaId,
      name: String(name).trim(),
      capacity: seatCapacity,
      formats: String(formats || '2D'),
      seats: {
        create: Array.from({ length: seatCapacity }, (_, index) => {
          const row = String.fromCharCode(65 + Math.floor(index / 10));
          const number = (index % 10) + 1;
          const multiplier = Math.floor(index / 10) === 0 ? 1.5 : Math.floor(index / 10) === 1 ? 1.25 : 1;
          return {
            row,
            number,
            type: multiplier === 1.5 ? 'VIP' : multiplier === 1.25 ? 'PREMIUM' : 'STANDARD',
            priceMultiplier: multiplier
          };
        })
      }
    },
    include: { seats: true }
  });
  res.status(201).json(serialize(room));
});

router.delete('/cinemas/:cinemaId/rooms/:roomId', authenticateToken, requireAdmin, async (req, res) => {
  const cinemaId = Number(req.params.cinemaId);
  const roomId = Number(req.params.roomId);
  if (!Number.isInteger(cinemaId) || !Number.isInteger(roomId)) {
    return res.status(400).json({ error: 'Invalid cinema or room id' });
  }
  const room = await prisma.room.findFirst({
    where: { id: roomId, cinemaId },
    include: { _count: { select: { showtimes: true } } }
  });
  if (!room) return res.status(404).json({ error: 'Room not found' });
  if (room._count.showtimes) {
    return res.status(409).json({ error: 'Remove the room showtimes before deleting this room' });
  }
  await prisma.$transaction(async tx => {
    await tx.ticketSeat.deleteMany({ where: { seat: { roomId } } });
    await tx.seat.deleteMany({ where: { roomId } });
    await tx.room.delete({ where: { id: roomId } });
  });
  res.status(204).send();
});

router.post('/cinemas', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { name, address, city, phone, email, image, formats } = req.body;
    if (!name) return res.status(400).json({ error: 'Cinema name is required' });
    const cinema = await prisma.cinema.create({
      data: { name, address: address || '', city: city || '', phone, email, image, formats: formats || '2D' }
    });
    res.status(201).json(serialize(cinema));
  } catch (error) {
    res.status(500).json({ error: 'Failed to create cinema' });
  }
});

router.put('/cinemas/:id', authenticateToken, requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  const fields = ['name', 'address', 'city', 'phone', 'email', 'image', 'formats'];
  const data = Object.fromEntries(fields.filter(field => req.body[field] !== undefined).map(field => [field, req.body[field]]));
  if (!Number.isInteger(id) || !Object.keys(data).length) {
    return res.status(400).json({ error: 'Valid cinema id and update fields are required' });
  }
  try {
    const cinema = await prisma.cinema.update({ where: { id }, data });
    res.json(serialize(cinema));
  } catch (error) {
    res.status(error.code === 'P2025' ? 404 : 400).json({
      error: error.code === 'P2025' ? 'Cinema not found' : 'Invalid cinema details'
    });
  }
});

router.delete('/cinemas/:id', authenticateToken, requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  try {
    await prisma.cinema.delete({ where: { id } });
    res.status(204).send();
  } catch (error) {
    res.status(error.code === 'P2025' ? 404 : 409).json({
      error: error.code === 'P2025' ? 'Cinema not found' : 'Remove its showtimes and halls before deleting this cinema'
    });
  }
});

router.get('/movies/:id/showtimes', async (req, res) => {
  const movieId = Number(req.params.id);
  if (!Number.isInteger(movieId)) return res.status(400).json({ error: 'Invalid movie id' });
  const showtimes = await prisma.showtime.findMany({
    where: { movieId, startsAt: { gte: new Date() } },
    include: { room: { include: { cinema: true } } },
    orderBy: { startsAt: 'asc' }
  });
  res.json(serialize(showtimes));
});

router.get('/showtimes/:id', async (req, res) => {
  const id = Number(req.params.id);
  const showtime = await prisma.showtime.findUnique({
    where: { id },
    include: {
      movie: true,
      room: { include: { cinema: true, seats: true } },
      tickets: {
        where: {
          OR: [
            { status: 'PAID' },
            { status: 'PENDING', createdAt: { gte: pendingExpiry() } }
          ]
        },
        include: { seats: true }
      }
    }
  });
  if (!showtime) return res.status(404).json({ error: 'Showtime not found' });
  res.json(serialize(showtime));
});

router.post('/showtimes', authenticateToken, requireAdmin, async (req, res) => {
  const { movieId, roomId, startsAt, endsAt, format, language, subtitles, price } = req.body;
  const numericMovieId = Number(movieId);
  const numericRoomId = Number(roomId);
  const showtimePrice = Number(price ?? 9);
  if (!Number.isInteger(numericMovieId) || !Number.isInteger(numericRoomId) || !startsAt || !endsAt) {
    return res.status(400).json({ error: 'Movie, room and showtime dates are required' });
  }
  if (!Number.isFinite(showtimePrice) || showtimePrice <= 0) {
    return res.status(400).json({ error: 'Showtime price must be greater than zero' });
  }
  const start = new Date(startsAt);
  const end = new Date(endsAt);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
    return res.status(400).json({ error: 'End time must be after start time' });
  }
  const room = await prisma.room.findUnique({ where: { id: numericRoomId } });
  if (!room) return res.status(404).json({ error: 'Room not found' });
  const selectedFormat = String(format || '2D');
  if (!room.formats.split(',').map(value => value.trim()).includes(selectedFormat)) {
    return res.status(400).json({ error: `Room does not support ${selectedFormat}` });
  }
  const conflict = await prisma.showtime.findFirst({
    where: { roomId: numericRoomId, AND: [{ startsAt: { lt: end } }, { endsAt: { gt: start } }] }
  });
  if (conflict) return res.status(409).json({ error: 'The room already has a showtime at this time' });
  try {
    const showtime = await prisma.showtime.create({
      data: {
        movieId: numericMovieId, roomId: numericRoomId, startsAt: start, endsAt: end,
        format: selectedFormat, language: language || 'Estonian', subtitles,
        price: showtimePrice, seatMultiplier: 1
      }
    });
    res.status(201).json(serialize(showtime));
  } catch (error) {
    res.status(400).json({ error: 'Invalid showtime data' });
  }
});

router.put('/admin/showtimes/:id', authenticateToken, requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  const { startsAt, endsAt, format, language, subtitles, price } = req.body;
  if (!Number.isInteger(id) || !startsAt || !endsAt || !Number.isFinite(Number(price)) || Number(price) <= 0) {
    return res.status(400).json({ error: 'Valid showtime, dates and price are required' });
  }
  const start = new Date(startsAt);
  const end = new Date(endsAt);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
    return res.status(400).json({ error: 'End time must be after start time' });
  }
  const existing = await prisma.showtime.findUnique({ where: { id } });
  if (!existing) return res.status(404).json({ error: 'Showtime not found' });
  const room = await prisma.room.findUnique({ where: { id: existing.roomId } });
  const selectedFormat = String(format || existing.format);
  if (!room.formats.split(',').map(value => value.trim()).includes(selectedFormat)) {
    return res.status(400).json({ error: `Room does not support ${selectedFormat}` });
  }
  const conflict = await prisma.showtime.findFirst({
    where: {
      id: { not: id },
      roomId: existing.roomId,
      AND: [{ startsAt: { lt: end } }, { endsAt: { gt: start } }]
    }
  });
  if (conflict) return res.status(409).json({ error: 'The room already has a showtime at this time' });
  const showtime = await prisma.showtime.update({
    where: { id },
    data: {
      startsAt: start,
      endsAt: end,
      format: selectedFormat,
      language: String(language || existing.language),
      subtitles: subtitles ? String(subtitles) : null,
      price: Number(Number(price).toFixed(2))
    },
    include: { movie: true, room: { include: { cinema: true } } }
  });
  res.json(serialize(showtime));
});

router.post('/showtimes/bulk', authenticateToken, requireAdmin, async (req, res) => {
  const { movieIds, roomIds, dates, times, format = '2D', language = 'Estonian', price = 9 } = req.body;
  const showtimePrice = Number(price);
  if (!Array.isArray(movieIds) || !Array.isArray(roomIds) || !Array.isArray(dates) || !Array.isArray(times)
    || !movieIds.length || !roomIds.length || !dates.length || !times.length
    || dates.length > 14 || times.length > 12
    || !Number.isFinite(showtimePrice) || showtimePrice <= 0) {
    return res.status(400).json({ error: 'Movies, rooms, dates and times are required' });
  }
  if (dates.some(date => typeof date !== 'string' || !isValidCalendarDate(date))) {
    return res.status(400).json({ error: 'Dates must be valid calendar dates in YYYY-MM-DD format' });
  }
  if (times.some(time => typeof time !== 'string' || !isValidShowtime(time))) {
    return res.status(400).json({ error: 'Showtime times must use 24-hour HH:mm format' });
  }
  const created = [];
  const conflicts = [];
  const selectedFormat = String(format || '2D');
  for (const movieId of movieIds) {
    const movie = await prisma.movie.findUnique({ where: { id: Number(movieId) } });
    if (!movie) continue;
    for (const roomId of roomIds) {
      const room = await prisma.room.findUnique({ where: { id: Number(roomId) } });
      if (!room) continue;
      if (!room.formats.split(',').map(value => value.trim()).includes(selectedFormat)) {
        conflicts.push({ movieId: movie.id, roomId: room.id, reason: `Room does not support ${selectedFormat}` });
        continue;
      }
      for (const date of dates) {
        for (const time of times) {
          const startsAt = new Date(`${date}T${time}:00`);
          if (startsAt <= new Date()) {
            conflicts.push({ movieId: movie.id, roomId: room.id, date, time, reason: 'Showtime starts in the past' });
            continue;
          }
          const endsAt = new Date(startsAt.getTime() + (movie.durationMin || 120) * 60000);
          const conflict = await prisma.showtime.findFirst({
            where: { roomId: room.id, AND: [{ startsAt: { lt: endsAt } }, { endsAt: { gt: startsAt } }] }
          });
          if (conflict) {
            conflicts.push({ movieId: movie.id, roomId: room.id, date, time });
            continue;
          }
          const showtime = await prisma.showtime.create({
            data: { movieId: movie.id, roomId: room.id, startsAt, endsAt, format: selectedFormat, language,
              price: showtimePrice, seatMultiplier: 1 }
          });
          created.push(showtime);
        }
      }
    }
  }
  res.status(201).json({ created: serialize(created).length, conflicts });
});

function isValidCalendarDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return parsed.getUTCFullYear() === year
    && parsed.getUTCMonth() === month - 1
    && parsed.getUTCDate() === day;
}

function isValidShowtime(value) {
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)) return false;
  return true;
}

router.get('/admin/showtimes', authenticateToken, requireAdmin, async (req, res) => {
  const showtimes = await prisma.showtime.findMany({
    where: { startsAt: { gte: new Date() } },
    include: { movie: true, room: { include: { cinema: true } } },
    orderBy: { startsAt: 'asc' }
  });
  res.json(serialize(showtimes));
});

router.delete('/admin/showtimes/:id', authenticateToken, requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid showtime id' });
  const showtime = await prisma.showtime.findUnique({
    where: { id },
    include: { tickets: true }
  });
  if (!showtime) return res.status(404).json({ error: 'Showtime not found' });
  if (showtime.tickets.some(ticket => ticket.status === 'PAID')) {
    return res.status(409).json({ error: 'Cannot delete a showtime with paid tickets' });
  }
  await prisma.$transaction([
    prisma.ticketSeat.deleteMany({ where: { ticket: { showtimeId: id } } }),
    prisma.ticket.deleteMany({ where: { showtimeId: id } }),
    prisma.showtime.delete({ where: { id } })
  ]);
  res.status(204).send();
});

router.post('/tickets', authenticateToken, async (req, res) => {
  const { showtimeId, seatIds } = req.body;
  if (!showtimeId || !Array.isArray(seatIds) || seatIds.length === 0) {
    return res.status(400).json({ error: 'Showtime and at least one seat are required' });
  }
  try {
    const ticket = await prisma.$transaction(async (tx) => {
      const showtime = await tx.showtime.findUnique({
        where: { id: Number(showtimeId) },
        include: { room: { include: { seats: true } }, movie: true }
      });
      if (!showtime) throw Object.assign(new Error('Showtime not found'), { status: 404 });
      const seats = await tx.seat.findMany({ where: { id: { in: seatIds.map(Number) }, roomId: showtime.roomId } });
      if (seats.length !== seatIds.length) throw Object.assign(new Error('One or more seats are invalid'), { status: 400 });
      const occupied = await tx.ticketSeat.findMany({
        where: {
          seatId: { in: seatIds.map(Number) },
          ticket: {
            is: {
              showtimeId: Number(showtimeId),
              OR: [
                { status: 'PAID' },
                { status: 'PENDING', createdAt: { gte: pendingExpiry() } }
              ]
            }
          }
        }
      });
      if (occupied.length) throw Object.assign(new Error('One or more seats are already booked'), { status: 409 });
      const totalPrice = seats.reduce(
        (sum, seat) => sum + Number(showtime.price) * Number(seat.priceMultiplier),
        0
      );
      const roundedTotalPrice = Number(totalPrice.toFixed(2));
      const created = await tx.ticket.create({
        data: {
          userId: req.user.id, showtimeId: Number(showtimeId), status: 'PENDING',
          totalPrice: roundedTotalPrice,
          seats: {
            create: seats.map(seat => ({
              seat: { connect: { id: seat.id } }
            }))
          }
        },
        include: { seats: { include: { seat: true } }, showtime: { include: { movie: true, room: { include: { cinema: true } } } } }
      });
      return created;
    });
    res.status(201).json(serialize(ticket));
  } catch (error) {
    res.status(error.status || 500).json({ error: error.status ? error.message : 'Booking failed' });
  }
});

router.get('/tickets', authenticateToken, async (req, res) => {
  await prisma.ticket.updateMany({
    where: {
      userId: req.user.id,
      status: 'PENDING',
      createdAt: { lt: pendingExpiry() }
    },
    data: { status: 'CANCELLED' }
  });
  const tickets = await prisma.ticket.findMany({
    where: { userId: req.user.id },
    include: { seats: { include: { seat: true } }, showtime: { include: { movie: true, room: { include: { cinema: true } } } } },
    orderBy: { createdAt: 'desc' }
  });
  res.json(serialize(tickets));
});

router.get('/tickets/:id', authenticateToken, async (req, res) => {
  const includeBooking = {
    seats: { include: { seat: true } },
    showtime: { include: { movie: true, room: { include: { cinema: true } } } }
  };
  const ticket = await prisma.ticket.findFirst({
    where: { publicId: req.params.id, userId: req.user.id },
    include: includeBooking
  });
  if (!ticket) return res.status(404).json({ error: 'Booking not found' });
  if (ticket.status === 'PENDING' && ticket.createdAt < pendingExpiry()) {
    await prisma.ticket.updateMany({
      where: { id: ticket.id, userId: req.user.id, status: 'PENDING', createdAt: { lt: pendingExpiry() } },
      data: { status: 'CANCELLED' }
    });
    const expiredTicket = await prisma.ticket.findUnique({
      where: { id: ticket.id },
      include: includeBooking
    });
    return res.status(410).json({
      error: 'Payment hold expired. Please choose your seats again.',
      ticket: serialize(expiredTicket)
    });
  }
  res.json(serialize(ticket));
});

router.post('/tickets/:id/pay', authenticateToken, async (req, res) => {
  const paymentMethod = String(req.body.paymentMethod || '');
  if (!['DEMO_CARD', 'DEMO_BANK'].includes(paymentMethod)) {
    return res.status(400).json({ error: 'Choose a supported demo payment method' });
  }
  const ticket = await prisma.ticket.findFirst({
    where: { publicId: req.params.id, userId: req.user.id }
  });
  if (!ticket) return res.status(404).json({ error: 'Booking not found' });
  if (ticket.status !== 'PENDING') return res.status(409).json({ error: 'This booking cannot be paid' });
  if (ticket.createdAt < pendingExpiry()) {
    await prisma.ticket.update({ where: { id: ticket.id }, data: { status: 'CANCELLED' } });
    return res.status(410).json({ error: 'Payment hold expired. Please choose your seats again.' });
  }
  const paymentReference = `DEMO-${ticket.publicId}`;
  let updated;
  try {
    updated = await prisma.$transaction(async tx => {
      const result = await tx.ticket.updateMany({
        where: {
          id: ticket.id,
          userId: req.user.id,
          status: 'PENDING',
          createdAt: { gte: pendingExpiry() }
        },
        data: { status: 'PAID', paidAt: new Date(), paymentMethod, paymentReference }
      });
      if (result.count !== 1) throw Object.assign(new Error('Booking is no longer payable'), { status: 409 });
      await tx.notification.create({
        data: {
          userId: req.user.id,
          title: 'Broneering kinnitatud',
          message: `Teie broneering ${ticket.publicId} on kinnitatud.`
        }
      });
      return tx.ticket.findUnique({
        where: { id: ticket.id },
        include: { seats: { include: { seat: true } }, showtime: { include: { movie: true, room: { include: { cinema: true } } } } }
      });
    });
  } catch (error) {
    if (error.status) return res.status(error.status).json({ error: error.message });
    console.error('Payment confirmation failed:', error);
    return res.status(500).json({ error: 'Payment confirmation failed. Please try again.' });
  }
  res.json(serialize(updated));
});

router.post('/tickets/:id/cancel', authenticateToken, async (req, res) => {
  const ticket = await prisma.ticket.findFirst({ where: { publicId: req.params.id, userId: req.user.id } });
  if (!ticket) return res.status(404).json({ error: 'Booking not found' });
  if (ticket.status !== 'PENDING') {
    return res.status(409).json({
      error: ticket.status === 'PAID'
        ? 'Paid bookings cannot be cancelled online. Contact the cinema for refund support.'
        : 'Booking is already cancelled'
    });
  }
  if (ticket.createdAt < pendingExpiry()) {
    await prisma.ticket.updateMany({
      where: { id: ticket.id, userId: req.user.id, status: 'PENDING', createdAt: { lt: pendingExpiry() } },
      data: { status: 'CANCELLED' }
    });
    return res.status(410).json({ error: 'Payment hold expired. This booking has been cancelled.' });
  }
  const cancelled = await prisma.$transaction(async tx => {
    const result = await tx.ticket.updateMany({
      where: {
        id: ticket.id,
        userId: req.user.id,
        status: 'PENDING',
        createdAt: { gte: pendingExpiry() }
      },
      data: { status: 'CANCELLED' }
    });
    if (result.count !== 1) return false;
    await tx.notification.create({
      data: {
        userId: req.user.id,
        title: 'Broneering tühistatud',
        message: `Broneering ${ticket.publicId} on tühistatud.`
      }
    });
    return true;
  });
  if (!cancelled) return res.status(409).json({ error: 'Booking has already changed and can no longer be cancelled.' });
  res.json({ success: true });
});

router.get('/favorites', authenticateToken, async (req, res) => {
  const favorites = await prisma.favorite.findMany({ where: { userId: req.user.id }, include: { movie: true } });
  res.json(serialize(favorites));
});

router.put('/favorites/:movieId', authenticateToken, async (req, res) => {
  const movieId = Number(req.params.movieId);
  const existing = await prisma.favorite.findUnique({ where: { userId_movieId: { userId: req.user.id, movieId } } });
  if (existing) {
    await prisma.favorite.delete({ where: { userId_movieId: { userId: req.user.id, movieId } } });
    return res.json({ favorite: false });
  }
  await prisma.favorite.create({ data: { userId: req.user.id, movieId } });
  res.json({ favorite: true });
});

router.get('/movies/:id/reviews', async (req, res) => {
  const reviews = await prisma.review.findMany({
    where: { movieId: Number(req.params.id), status: 'APPROVED' },
    include: { user: { select: { name: true, avatar: true } } },
    orderBy: { createdAt: 'desc' }
  });
  res.json(serialize(reviews));
});

router.post('/movies/:id/reviews', authenticateToken, async (req, res) => {
  const rating = Number(req.body.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 10) return res.status(400).json({ error: 'Rating must be between 1 and 10' });
  const review = await prisma.review.upsert({
    where: { userId_movieId: { userId: req.user.id, movieId: Number(req.params.id) } },
    update: { rating, text: String(req.body.text || '').slice(0, 2000) },
    create: { userId: req.user.id, movieId: Number(req.params.id), rating, text: String(req.body.text || '').slice(0, 2000) }
  });
  res.json(serialize(review));
});

router.get('/notifications', authenticateToken, async (req, res) => {
  const notifications = await prisma.notification.findMany({ where: { userId: req.user.id }, orderBy: { createdAt: 'desc' }, take: 50 });
  res.json(serialize(notifications));
});

router.post('/notifications/read', authenticateToken, async (req, res) => {
  await prisma.notification.updateMany({ where: { userId: req.user.id, read: false }, data: { read: true } });
  res.json({ success: true });
});

router.get('/admin/reviews', authenticateToken, requireAdmin, async (req, res) => {
  const reviews = await prisma.review.findMany({
    include: {
      user: { select: { id: true, name: true, email: true, avatar: true } },
      movie: { select: { id: true, title: true } }
    },
    orderBy: { createdAt: 'desc' }
  });
  res.json(serialize(reviews));
});

router.delete('/admin/reviews/:id', authenticateToken, requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid review id' });
  try {
    await prisma.review.delete({ where: { id } });
    res.status(204).send();
  } catch (error) {
    if (error.code === 'P2025') return res.status(404).json({ error: 'Review not found' });
    res.status(500).json({ error: 'Failed to delete review' });
  }
});

router.post('/assistant', async (req, res) => {
  const query = String(req.body.query || '').trim();
  if (!query) return res.status(400).json({ error: 'Question is required' });
  const movies = await prisma.movie.findMany({ include: { showtimes: { include: { room: { include: { cinema: true } } }, take: 3 } } });
  const lower = query.toLowerCase();
  const wants = (words) => words.some(word => lower.includes(word));
  let candidates = movies.filter(movie => {
    const text = `${movie.title} ${movie.description || ''} ${movie.genre || ''}`.toLowerCase();
    return wants(['triller', 'thriller', 'põnev']) ? /thriller|triller|põnev/.test(text)
      : wants(['nalja', 'komööd', 'comedy', 'humor']) ? /comedy|komöö|nalja/.test(text)
      : wants(['romanti', 'romance']) ? /romance|romanti|draama/.test(text)
      : text.includes(lower.replace(/[^a-z0-9õäöü ]/gi, '').trim());
  });
  if (candidates.length === 0) candidates = movies.slice().sort((a, b) => Number(b.rating) - Number(a.rating));
  if (wants(['kaks tundi', 'two hours', '2 hours']) || /kuni 120/.test(lower)) candidates = candidates.filter(movie => movie.durationMin <= 120);
  candidates = candidates.slice(0, 5);
  res.json(serialize(candidates.map(movie => ({
    ...movie,
    recommendationReason: wants(['triller', 'thriller', 'põnev']) ? 'Sobib pingelise õhtu valida.' :
      wants(['romanti', 'romance']) ? 'Emotsionaalsem romantiline või draamaline valik.' :
      'Parima sobivuse tulemuse valiti olemasolevate andmete põhjal.'
  }))));
});

router.post('/admin/generate-description', authenticateToken, requireAdmin, async (req, res) => {
  const movie = await prisma.movie.findUnique({ where: { id: Number(req.body.movieId) } });
  if (!movie) return res.status(404).json({ error: 'Movie not found' });
  const seed = movie.description || `${movie.title} on ${movie.genre || 'kino'} žanris ${movie.durationMin} minuti pikkune film.`;
  res.json({
    shortDescription: `${movie.title} — kaasahaarav ${movie.durationMin}-minutiline kinokogemus.`,
    extendedDescription: `${seed} See ${movie.genre || 'filmi'} pakub publikule pingelise ja meeldejääva loo.`,
    promotionalText: `Vaata kinodes: ${movie.title}. ${movie.description || 'Tule avastama!'}`,
    suggestedGenres: (movie.genre || '').split(',').map(value => value.trim()).filter(Boolean)
  });
});

router.get('/dashboard', authenticateToken, requireAdmin, async (req, res) => {
  const [movies, cinemas, showtimes, users, tickets] = await Promise.all([
    prisma.movie.count(), prisma.cinema.count(), prisma.showtime.count(), prisma.user.count(),
    prisma.ticket.findMany({ where: { status: { not: 'CANCELLED' } }, include: { showtime: { include: { movie: true } } } })
  ]);
  const paidTickets = tickets.filter(ticket => ticket.status === 'PAID');
  const sales = paidTickets.reduce((sum, ticket) => sum + Number(ticket.totalPrice), 0);
  const popular = {};
  paidTickets.forEach(ticket => {
    const title = ticket.showtime.movie.title;
    popular[title] = (popular[title] || 0) + 1;
  });
  res.json({
    movies, cinemas, showtimes, users, bookings: tickets.length, sales,
    popularMovies: Object.entries(popular).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([title, count]) => ({ title, count }))
  });
});

export default router;
