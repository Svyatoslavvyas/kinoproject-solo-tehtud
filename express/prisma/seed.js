import bcrypt from 'bcrypt';
import prisma from '../prismaClient.js';

const poster = (id) => `https://image.tmdb.org/t/p/w500/${id}`;
const movies = [
  ['Interstellar', 'Inglise', 'Sci-fi/Draama', 'Taevakeha saastab põlde ja jõuab Maa lõplik piir.', 169, 9.5, '10', 'Christopher Nolan', 'Matthew McConaughey, Anne Hathaway', 'Dnf6SgJrS.jpg'],
  ['The Dark Knight', 'Inglise', 'Action/Drama', 'Gothami linn ja Batman puutuvad kokku Jockeri kaoses.', 152, 9.2, '12', 'Christopher Nolan', 'Christian Bale, Heath Ledger', 'qJ2tW6WMUDux911r6m7haRef0WH.jpg'],
  ['Inception', 'Inglise', 'Sci-fi/Thriller', 'Varas varastab saladusi inimeste unistuste kaudu.', 148, 8.8, '12', 'Christopher Nolan', 'Leonardo DiCaprio, Elliot Page', 'ljsZTbVsrQSqZgWeep2B1QiDKvy.jpg'],
  ['The Matrix', 'Inglise', 'Sci-fi/Action', 'Hacker Neo avastab reaalsuse ja võtab osa vastupanust.', 136, 8.7, '16', 'Wachowski', 'Keanu Reeves, Carrie-Anne Moss', 'f89U3ADr1oiB1s9GkdPOEpXUk5H.jpg'],
  ['Gladiator', 'Inglise', 'Action/Drama', 'Rooma kindral otsib kättemaksu ja noore pärija vastu.', 155, 8.5, '16', 'Ridley Scott', 'Russell Crowe, Joaquin Phoenix', 'ty8TGRuvJLPUmAR1H1nRIsgwvim.jpg'],
  ['Dune: Part Two', 'Inglise', 'Sci-fi/Drama', 'Paul Atreides liitub fremenitega, et võidelda elurikka piirkonna eest.', 166, 8.8, '12', 'Denis Villeneuve', 'Timothee Chalamet, Zendaya', '1pdfLvkbY9ohJlCjQH2CZjjYVvJ.jpg'],
  ['Oppenheimer', 'Inglise', 'Biography/Drama', 'Atoombombi looja peab kandma oma leiutise moraalseid tagajärgi.', 180, 8.6, '12', 'Christopher Nolan', 'Cillian Murphy, Emily Blunt', '8Gxv8gSFCU0XGDykEGv7zR1n2ua.jpg'],
  ['The Grand Budapest Hotel', 'Inglise', 'Comedy/Drama', 'Hotelli concierge ja tema abilised satuvad kunstivargusest tulenevasse seiklusse.', 99, 8.1, '12', 'Wes Anderson', 'Ralph Fiennes, Tony Revolori', 'eWdyYQreja6JGCzqHWXpWHDrrPo.jpg'],
  ['Parasite', 'Korea/Süstitrid', 'Drama/Thriller', 'Kahe pereliikmete teed põimuvad sõjas kihistusi.', 132, 8.5, '16', 'Bong Joon-ho', 'Song Kang-ho, Lee Sun-kyun', '7IiTTgloJzvGI1TAYymCfbfl3vT.jpg'],
  ['Everything Everywhere All at Once', 'Inglise', 'Comedy/Sci-fi', 'Tavaline perenaine avastab mitmemõõtmelise universumi.', 139, 7.8, '12', 'Daniels', 'Michelle Yeoh, Ke Huy Quan', 'w3LxiVYdWWRvEVdn5RYq6jIqkb1.jpg'],
  ['Spider-Man: Across the Spider-Verse', 'Inglise', 'Animation/Action', 'Miles Morales seikleb multiversumis, kus superkangelased on lahku aetud.', 140, 8.6, '7', 'Joaquim Dos Santos', 'Shameik Moore, Hailee Steinfeld', '8Vt6mWEReuy4Of61Lnj5Xj704m8.jpg'],
  ['The Shawshank Redemption', 'Inglise', 'Drama', 'Kaks vangitarre sõpru leiavad lootust vanglas.', 142, 9.3, '12', 'Frank Darabont', 'Tim Robbins, Morgan Freeman', 'q6y0Go1tsGEsmtFryDOJo3dEmqu.jpg'],
  ['Forrest Gump', 'Inglise', 'Drama/Romance', 'Hea südamlik Forrest elab tähelepanuväärset Ameerika ajalugu.', 142, 8.8, '12', 'Robert Zemeckis', 'Tom Hanks, Robin Wright', 'arw2vcBveWOVZr6pxd9XTd1TdQa.jpg'],
  ['The Lord of the Rings', 'Inglise', 'Fantasy/Adventure', 'Frodo peab viima sõrmuse hukutule mäele.', 178, 8.9, '12', 'Peter Jackson', 'Elijah Wood, Ian McKellen', '6oom5QYQ2yQTMJIbnvbkBL9cHo6.jpg'],
  ['The Lion King', 'Inglise', 'Animation/Family', 'Noor lõvi õppib oma kuningriiki juhtima.', 88, 8.5, '7', 'Roger Allers', 'Matthew Broderick, James Earl Jones', 'sKCr78MXSLixwmZ8DyJLrpMsd15.jpg'],
  ['Back to the Future', 'Inglise', 'Sci-fi/Comedy', 'Teismeline Marty McFly satub ajas tagasi.', 116, 8.5, '7', 'Robert Zemeckis', 'Michael J. Fox, Christopher Lloyd', 'fNOH9f1aA7XRTzl1sAOx9iF553Q.jpg'],
  ['Joker', 'Inglise', 'Drama/Thriller', 'Arthuri isiksus muutub üha tumedamaks, muutudes Jokkeriks.', 122, 8.4, '16', 'Todd Phillips', 'Joaquin Phoenix, Robert De Niro', 'udDclJoHjfjb8Ekgsd4FDteOkCU.jpg'],
  ['La La Land', 'Inglise', 'Musical/Romance', 'Tantsija ja pianist püüavad Los Angeleses oma unistusi täita.', 128, 8.0, '12', 'Damien Chazelle', 'Emma Stone, Ryan Gosling', 'uDO8zWDhfWwoFdKS4fzkUJt0Rf0.jpg'],
  ['Top Gun: Maverick', 'Inglise', 'Action/Drama', 'Vana piloot Maverick juhendab noori pigem kogenud sõduriteks.', 130, 8.3, '12', 'Joseph Kosinski', 'Tom Cruise, Miles Teller', '62HCnUTziyWcpDaBO2i1DX17ljH.jpg'],
  ['John Wick', 'Inglise', 'Action/Thriller', 'Endine palgamõrvar otsib vendade vastu kättemaksu.', 101, 7.4, '16', 'Chad Stahelski', 'Keanu Reeves, Willem Dafoe', 'fZPSd91yGE9fCcCe6OoQr6E3Bev.jpg'],
  ['Barbie', 'Inglise', 'Comedy/Fantasy', 'Barbie lahkub idealiseeritud maailmast, et leida end ise.', 114, 7.1, '12', 'Greta Gerwig', 'Margot Robbie, Ryan Gosling', 'iuFNMS8U5cb6xfzi51Dbkovj7vM.jpg'],
  ['Avatar: The Way of Water', 'Inglise', 'Sci-fi/Adventure', 'Sully pere otsib turvalisust uuel ookeani maailmas.', 192, 7.6, '12', 'James Cameron', 'Sam Worthington, Zoe Saldana', 't6HIqrRAclMCA60NsSmeqe9RmNV.jpg'],
  ['Paddington in Peru', 'Inglise', 'Comedy/Family', 'Armastatud karu ja tema pere reisi Avlo Peruu.', 106, 7.2, '7', 'Dougal Wilson', 'Ben Whishaw, Hugh Bonneville', 'kLVuL4M6A4WbN0FvN0G2xD4nSg.jpg'],
  ['The Wild Robot', 'Inglise', 'Animation/Family', 'Robot, kes satub metsikult saarele, õpib ellu jääma ja hoolima.', 102, 8.2, '7', 'Chris Sanders', 'Lupita Nyong’o, Pedro Pascal', 'wTnV3PCVW5O92JMrFvvrRcV39RU.jpg']
];

async function main() {
  await prisma.notification.deleteMany();
  await prisma.review.deleteMany();
  await prisma.favorite.deleteMany();
  await prisma.ticketSeat.deleteMany();
  await prisma.ticket.deleteMany();
  await prisma.showtime.deleteMany();
  await prisma.seat.deleteMany();
  await prisma.room.deleteMany();
  await prisma.cinema.deleteMany();
  await prisma.movieGenre.deleteMany();
  await prisma.movie.deleteMany();
  await prisma.genre.deleteMany();
  await prisma.user.deleteMany();

  for (const [title, language, genre, description, duration, rating, age, director, cast, posterId] of movies) {
    const genres = genre.split('/').map(value => value.trim());
    const movie = await prisma.movie.create({
      data: {
        title, language, genre, description, durationMin: duration, length: `${Math.floor(duration / 60)}h ${duration % 60}min`,
        basePrice: 9.5, rating: Number(rating), ageRating: age, director, cast,
        status: 'IN_THEATERS', posterSmall: poster(posterId),
        trailer: 'https://www.youtube.com/embed/ScMzIvxBSi4'
      }
    });
    for (const name of genres) {
      const genreRecord = await prisma.genre.upsert({ where: { name }, update: {}, create: { name } });
      await prisma.movieGenre.create({ data: { movieId: movie.id, genreId: genreRecord.id } });
    }
  }

  const [adminPassword, userPassword] = await Promise.all([bcrypt.hash('Admin123!', 12), bcrypt.hash('User123!', 12)]);
  const admin = await prisma.user.create({ data: { name: 'Cinema Administrator', email: 'admin@kino.ee', password: adminPassword, role: 'ADMIN' } });
  const user = await prisma.user.create({ data: { name: 'Demo Customer', email: 'user@kino.ee', password: userPassword, role: 'USER' } });

  const cinemaData = [
    ['Apollo Solaris', 'Estonia pst 9', 'Tallinn', '2D, 3D', 'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba'],
    ['Apollo Coca-Cola Plaza', 'Hobujaama 4', 'Tallinn', '2D, 3D, IMAX', 'https://images.unsplash.com/photo-1517604931442-7e0c8ed2963c'],
    ['Apollo Ülemiste', 'Lääne tänav 3', 'Tallinn', '2D, 3D', 'https://images.unsplash.com/photo-1478720568477-152d9b164e26'],
    ['Apollo Tartu', 'Turu 1', 'Tartu', '2D, 3D, IMAX', 'https://images.unsplash.com/photo-1485846234645-a62644f84728']
  ];
  const seededCinemas = [];
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  for (let ci = 0; ci < cinemaData.length; ci++) {
    const [name, address, city, cinemaFormats, image] = cinemaData[ci];
    const cinema = await prisma.cinema.create({ data: { name, address, city, location: `${city}, ${address}`, phone: `+372 555 10${ci}`, email: `info${ci}@kino.ee`, formats: cinemaFormats, image } });
    seededCinemas.push(cinema);
    for (let ri = 1; ri <= 6; ri++) {
      const formats = ri >= 5 && cinemaFormats.includes('IMAX') ? '2D, 3D, IMAX' : '2D, 3D';
      const room = await prisma.room.create({
        data: {
          cinemaId: cinema.id,
          name: formats.includes('IMAX') && ri >= 5 ? `IMAX saal ${ri - 4}` : `Saali ${ri}`,
          capacity: 64,
          formats
        }
      });
      for (const row of ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']) {
        for (let number = 1; number <= 8; number++) {
          await prisma.seat.create({ data: { roomId: room.id, row, number, type: row === 'A' ? 'VIP' : (row === 'B' ? 'PREMIUM' : 'STANDARD'), priceMultiplier: row === 'A' ? 1.5 : (row === 'B' ? 1.25 : 1) } });
        }
      }
    }
  }

  const allMovies = await prisma.movie.findMany();
  const rooms = await prisma.room.findMany({ include: { seats: true }, orderBy: { id: 'asc' } });
  const times = ['09:00', '12:45', '16:30', '20:15'];
  const showtimes = [];
  for (let day = 1; day <= 14; day++) {
    for (let index = 0; index < allMovies.length; index++) {
      const movie = allMovies[index];
      for (let cinemaIndex = 0; cinemaIndex < seededCinemas.length; cinemaIndex++) {
        const cinemaRooms = rooms.filter(room => room.cinemaId === seededCinemas[cinemaIndex].id);
        const room = cinemaRooms[Math.floor(index / times.length)];
        const timeIndex = (index % times.length + cinemaIndex) % times.length;
        const [hour, minute] = times[timeIndex].split(':').map(Number);
        const startsAt = new Date(now);
        startsAt.setDate(startsAt.getDate() + day);
        startsAt.setHours(hour, minute, 0, 0);
        const endsAt = new Date(startsAt.getTime() + movie.durationMin * 60000);
        const format = room.formats.includes('IMAX') && (day + timeIndex) % 3 === 0
          ? 'IMAX'
          : ((day + timeIndex) % 2 === 0 ? '3D' : '2D');
        const price = Number((
          7.5 + timeIndex * 0.75 + (day % 3) * 0.5 + cinemaIndex * 0.35 +
          (format === 'IMAX' ? 3 : format === '3D' ? 1 : 0)
        ).toFixed(2));
        const showtime = await prisma.showtime.create({
          data: {
            movieId: movie.id,
            roomId: room.id,
            startsAt,
            endsAt,
            format,
            language: cinemaIndex % 2 === 0 ? 'Estonian' : 'English',
            subtitles: 'Estonian, English',
            price,
            seatMultiplier: 1
          }
        });
        showtimes.push({ showtime, room, price });
      }
    }
  }

  for (const { showtime, room, price } of showtimes) {
    const availableSeats = [...room.seats];
    for (let index = availableSeats.length - 1; index > 0; index--) {
      const swapIndex = Math.floor(Math.random() * (index + 1));
      [availableSeats[index], availableSeats[swapIndex]] = [availableSeats[swapIndex], availableSeats[index]];
    }
    const occupiedSeats = availableSeats.slice(0, 3 + Math.floor(Math.random() * 10));
    const totalPrice = occupiedSeats.reduce(
      (sum, seat) => sum + price * Number(seat.priceMultiplier),
      0
    );
    await prisma.ticket.create({
      data: {
        userId: user.id,
        showtimeId: showtime.id,
        status: 'PAID',
        paidAt: new Date(),
        totalPrice: Number(totalPrice.toFixed(2)),
        seats: {
          create: occupiedSeats.map(seat => ({ seat: { connect: { id: seat.id } } }))
        }
      }
    });
  }

  const firstMovie = allMovies[0];
  await prisma.favorite.create({ data: { userId: user.id, movieId: firstMovie.id } });
  await prisma.review.create({ data: { userId: user.id, movieId: firstMovie.id, rating: 9, text: 'Võimas visuaalne kogemus ja väga mõtlemapanev lugu.' } });
  await prisma.notification.create({ data: { userId: user.id, title: 'Tere tulemast!', message: 'Sinu kino konto on valmis kasutamiseks.' } });
  console.log(`Seeded ${movies.length} movies, cinemas, rooms, seats and showtimes.`);
  console.log('Demo accounts: admin@kino.ee / Admin123! and user@kino.ee / User123!');
}

main()
  .catch(error => { console.error(error); process.exit(1); })
  .finally(async () => prisma.$disconnect());
