<template>
  <main class="admin-page">
    <header class="admin-heading">
      <div>
        <p class="eyebrow">KINO HALDUS</p>
        <h1>Administraatori töölaud</h1>
      </div>
      <button class="secondary-button" @click="loadData">Värskenda</button>
    </header>

    <div v-if="message" class="notice" :class="{ 'notice-error': messageType === 'error' }" role="status">
      {{ message }}
      <button aria-label="Sulge teade" @click="message = ''">×</button>
    </div>

    <div v-if="loading" class="panel empty">Laadin haldusandmeid...</div>
    <template v-else>
      <section v-if="dashboard" class="stats-grid">
        <article><span>Filmid</span><strong>{{ dashboard.movies }}</strong></article>
        <article><span>Kinod</span><strong>{{ dashboard.cinemas }}</strong></article>
        <article><span>Tulevased seansid</span><strong>{{ dashboard.showtimes }}</strong></article>
        <article><span>Broneeringud</span><strong>{{ dashboard.bookings }}</strong></article>
        <article><span>Piletimüük kokku</span><strong>{{ money(dashboard.sales) }} €</strong></article>
      </section>

      <nav aria-label="Haldussektsioonid" class="tabs">
        <button v-for="item in tabs" :key="item.id" :class="{ active: tab === item.id }" @click="tab = item.id">
          {{ item.label }}
        </button>
      </nav>

      <section v-if="tab === 'movies'" class="admin-grid">
        <div class="panel">
          <div class="section-heading">
            <div><p class="eyebrow">FILMID JA TREILERID</p><h2>{{ editingMovieId ? 'Muuda filmi' : 'Lisa film' }}</h2></div>
            <button v-if="editingMovieId" class="text-button" @click="resetMovieForm">Uus film</button>
          </div>
          <form class="form-grid" @submit.prevent="saveMovie">
            <label>Pealkiri<input v-model.trim="movieForm.title" maxlength="160" required></label>
            <label>Žanr<input v-model.trim="movieForm.genre" placeholder="Draama, ulme"></label>
            <label>Kestus (min)<input
              v-model.number="movieForm.durationMin"
              max="500"
              min="1"
              required
              type="number"
            ></label>
            <label>Baashind (€)<input
              v-model.number="movieForm.basePrice"
              min="0.01"
              required
              step="0.01"
              type="number"
            ></label>
            <label>Vanusepiirang<input v-model.trim="movieForm.ageRating" placeholder="12"></label>
            <label>Keel<input v-model.trim="movieForm.language" placeholder="Eesti"></label>
            <label class="span-two">Plakati pildi URL<input v-model.trim="movieForm.posterSmall" placeholder="https://..." type="url"></label>
            <label class="span-two">Taustapildi URL<input v-model.trim="movieForm.banner" placeholder="https://..." type="url"></label>
            <label class="span-two">YouTube'i või video URL
              <input v-model.trim="movieForm.trailer" placeholder="https://www.youtube.com/watch?v=..." type="url">
              <small>Toetatud YouTube'i lingid ja otselingid videofailidele.</small>
            </label>
            <label class="span-two">Kirjeldus<textarea v-model.trim="movieForm.description" rows="4" /></label>
            <button class="primary-button span-two" :disabled="saving">{{ saving ? 'Salvestan...' : editingMovieId ? 'Salvesta muudatused' : 'Lisa film' }}</button>
          </form>
        </div>
        <div class="panel">
          <div class="section-heading"><div><p class="eyebrow">KATALOOG</p><h2>{{ movies.length }} filmi</h2></div></div>
          <div class="item-list">
            <article v-for="movie in movies" :key="movie.id" class="list-item">
              <img :alt="movie.title" :src="movie.posterSmall || posterFallback" @error="usePosterFallback">
              <div class="item-main"><strong>{{ movie.title }}</strong><small>{{ movie.durationMin }} min · {{ money(movie.basePrice) }} € · {{ movie.trailer ? 'Treiler lisatud' : 'Treiler puudub' }}</small></div>
              <button class="text-button" @click="editMovie(movie)">Muuda</button>
              <button aria-label="Kustuta film" class="danger-button" @click="deleteMovie(movie)">×</button>
            </article>
          </div>
        </div>
      </section>

      <section v-else-if="tab === 'cinemas'" class="admin-grid">
        <div class="panel">
          <div class="section-heading"><div><p class="eyebrow">KINODE HALDUS</p><h2>{{ editingCinemaId ? 'Muuda kino' : 'Lisa kino' }}</h2></div></div>
          <form class="form-grid" @submit.prevent="saveCinema">
            <label>Nimi<input v-model.trim="cinemaForm.name" required></label>
            <label>Linn<input v-model.trim="cinemaForm.city"></label>
            <label class="span-two">Aadress<input v-model.trim="cinemaForm.address"></label>
            <label>Telefon<input v-model.trim="cinemaForm.phone"></label>
            <label>E-post<input v-model.trim="cinemaForm.email" type="email"></label>
            <label class="span-two">Toetatud formaadid<input v-model.trim="cinemaForm.formats" placeholder="2D, 3D, IMAX"></label>
            <button class="primary-button span-two" :disabled="saving">{{ editingCinemaId ? 'Salvesta kino' : 'Lisa kino' }}</button>
            <button v-if="editingCinemaId" class="secondary-button span-two" type="button" @click="resetCinemaForm">Tühista muutmine</button>
          </form>

          <hr>
          <h2>Lisa kinosaal</h2>
          <form class="form-grid" @submit.prevent="createRoom">
            <label>Kino<select v-model.number="roomForm.cinemaId" required><option disabled value="">Vali kino</option><option v-for="cinema in cinemas" :key="cinema.id" :value="cinema.id">{{ cinema.name }}</option></select></label>
            <label>Saali nimi<input v-model.trim="roomForm.name" placeholder="IMAX saal 1" required></label>
            <label>Kohtade arv<input
              v-model.number="roomForm.capacity"
              max="500"
              min="1"
              required
              type="number"
            ></label>
            <label>Formaadid<input v-model.trim="roomForm.formats" placeholder="2D, IMAX"></label>
            <button class="primary-button span-two" :disabled="saving">Loo saal ja kohad</button>
          </form>
        </div>
        <div class="panel">
          <div class="section-heading"><div><p class="eyebrow">KINOD JA SAALID</p><h2>{{ cinemas.length }} kino</h2></div></div>
          <div class="item-list">
            <article v-for="cinema in cinemas" :key="cinema.id" class="cinema-item">
              <div class="section-heading">
                <div><strong>{{ cinema.name }}</strong><small>{{ cinema.address }} · {{ cinema.city }}</small></div>
                <button class="text-button" @click="editCinema(cinema)">Muuda</button>
                <button v-if="cinema.rooms.length === 0" aria-label="Kustuta kino" class="danger-button" @click="deleteCinema(cinema)">×</button>
              </div>
              <div v-if="cinema.rooms.length > 0" class="room-list">
                <div v-for="room in cinema.rooms" :key="room.id">
                  <span>{{ room.name }} · {{ room.capacity }} kohta · {{ room.formats }}</span>
                  <button class="text-button" @click="deleteRoom(cinema, room)">Eemalda saal</button>
                </div>
              </div>
              <small v-else class="muted">Saale pole veel lisatud.</small>
            </article>
          </div>
        </div>
      </section>

      <section v-else-if="tab === 'reviews'" class="panel">
        <div class="section-heading">
          <div><p class="eyebrow">KASUTAJA SISU</p><h2>{{ reviews.length }} arvustust</h2></div>
        </div>
        <div v-if="reviews.length" class="item-list reviews-admin-list">
          <article v-for="review in reviews" :key="review.id" class="review-admin-item">
            <div class="item-main">
              <strong>{{ review.movie?.title || 'Film' }}</strong>
              <small>{{ review.user?.name || review.user?.email || 'Kasutaja' }} · {{ review.user?.email }} · ★ {{ review.rating }}/10</small>
              <p v-if="review.text">{{ review.text }}</p>
              <small>{{ dateTime(review.createdAt) }}</small>
            </div>
            <button aria-label="Kustuta arvustus" class="danger-button" @click="deleteReview(review)">×</button>
          </article>
        </div>
        <p v-else class="muted">Arvustusi pole veel lisatud.</p>
      </section>

      <section v-else class="panel">
        <div class="section-heading">
          <div><p class="eyebrow">SEANSSIDE KALENDER</p><h2>Lisa mitu seanssi korraga</h2></div>
        </div>
        <form class="schedule-form" @submit.prevent="createShowtimes">
          <fieldset>
            <legend>Filmid</legend>
            <div class="choice-grid">
              <label v-for="movie in movies" :key="movie.id" class="choice"><input v-model="schedule.movieIds" type="checkbox" :value="movie.id"><span>{{ movie.title }}</span></label>
            </div>
          </fieldset>
          <fieldset>
            <legend>Kinosaalid</legend>
            <div class="choice-grid">
              <label v-for="room in allRooms" :key="room.id" class="choice" :class="{ 'unsupported-room': !roomSupportsFormat(room, schedule.format) }"><input v-model="schedule.roomIds" type="checkbox" :value="room.id"><span>{{ room.cinemaName }} · {{ room.name }} <small>{{ room.formats }}</small></span></label>
            </div>
          </fieldset>
          <div class="form-grid schedule-fields">
            <label>Alguskuupäev<input v-model="schedule.startDate" :min="today" required type="date"></label>
            <label>Päevi edasi<input
              v-model.number="schedule.days"
              max="14"
              min="1"
              required
              type="number"
            ></label>
            <label>Alghind (€)<input
              v-model.number="schedule.price"
              min="0.01"
              required
              step="0.01"
              type="number"
            ></label>
            <label>Formaat<select v-model="schedule.format"><option>2D</option><option>3D</option><option>IMAX</option><option>4DX</option></select></label>
            <label>Keel<input v-model.trim="schedule.language" required></label>
          </div>
          <fieldset>
            <legend>Algusajad</legend>
            <div class="time-options">
              <label v-for="time in availableTimes" :key="time" class="choice"><input v-model="schedule.times" type="checkbox" :value="time"><span>{{ time }}</span></label>
            </div>
          </fieldset>
          <p class="muted">Kattuvad seansid jäetakse loomata. Valitud formaati mittetoetavad saalid tuleb valikust eemaldada.</p>
          <p v-if="unsupportedRooms.length > 0" class="format-warning" role="alert">Valitud formaat pole toetatud järgmistes saalides: {{ unsupportedRooms.map(room => `${room.cinemaName} · ${room.name}`).join(', ') }}</p>
          <button class="primary-button" :disabled="saving || unsupportedRooms.length > 0">{{ saving ? 'Loon seansse...' : 'Loo valitud seansid' }}</button>
        </form>

        <div v-if="bulkResult" class="bulk-result" role="status">
          Loodi {{ bulkResult.created }} seanssi.
          <span v-if="bulkResult.conflicts.length > 0"> {{ bulkResult.conflicts.length }} kattuvat või toetamata kombinatsiooni jäeti vahele.</span>
          <ul v-if="bulkResult.conflicts.length > 0" class="conflict-list">
            <li v-for="(conflict, index) in bulkResult.conflicts.slice(0, 10)" :key="`${conflict.movieId}-${conflict.roomId}-${conflict.date || index}-${conflict.time || ''}`">
              {{ movies.find(movie => movie.id === conflict.movieId)?.title || 'Film' }} ·
              {{ allRooms.find(room => room.id === conflict.roomId)?.cinemaName || 'Kino' }} ·
              {{ allRooms.find(room => room.id === conflict.roomId)?.name || 'Saal' }}
              <span v-if="conflict.date">· {{ conflict.date }} {{ conflict.time }}</span>
              <span v-if="conflict.reason">· {{ conflict.reason }}</span>
            </li>
          </ul>
        </div>
        <div class="section-heading list-heading"><div><p class="eyebrow">TULEVASED SEANSSID</p><h2>{{ showtimes.length }} seanssi</h2></div></div>
        <div class="item-list showtime-list">
          <article v-for="show in showtimes" :key="show.id" class="list-item showtime-item">
            <template v-if="editingShowtimeId === show.id">
              <div class="edit-showtime">
                <strong>{{ show.movie.title }} · {{ show.room.cinema.name }} · {{ show.room.name }}</strong>
                <div class="form-grid">
                  <label>Algus<input v-model="showtimeForm.startsAt" required type="datetime-local"></label>
                  <label>Hind (€)<input
                    v-model.number="showtimeForm.price"
                    min="0.01"
                    required
                    step="0.01"
                    type="number"
                  ></label>
                  <label>Formaat<input v-model.trim="showtimeForm.format" required></label>
                  <label>Keel<input v-model.trim="showtimeForm.language" required></label>
                </div>
                <div class="actions"><button class="primary-button" :disabled="saving" @click="updateShowtime(show)">Salvesta</button><button class="secondary-button" @click="editingShowtimeId = null">Tühista</button></div>
              </div>
            </template>
            <template v-else>
              <div class="item-main">
                <strong>{{ show.movie.title }}</strong>
                <small>{{ dateTime(show.startsAt) }} · {{ show.room.cinema.name }} · {{ show.room.name }} · {{ show.format }} · {{ money(show.price) }} €</small>
              </div>
              <button class="text-button" @click="editShowtime(show)">Muuda</button>
              <button aria-label="Kustuta seanss" class="danger-button" @click="deleteShowtime(show)">×</button>
            </template>
          </article>
          <p v-if="showtimes.length === 0" class="muted">Tulevasi seansse pole.</p>
        </div>
      </section>
    </template>
  </main>
</template>

<script setup>
  import { computed, onMounted, reactive, ref } from 'vue'
  import posterFallback from '@/assets/poster1.jpg'
  import { API_URL } from '@/config'

  const tabs = [
    { id: 'movies', label: 'Filmid ja treilerid' },
    { id: 'cinemas', label: 'Kinod ja saalid' },
    { id: 'reviews', label: 'Arvustused' },
    { id: 'schedule', label: 'Seansid' },
  ]
  const today = localDate(new Date())
  const availableTimes = ['10:00', '13:00', '16:00', '19:00', '22:00']
  const tab = ref('movies')
  const loading = ref(true)
  const saving = ref(false)
  const message = ref('')
  const messageType = ref('success')
  const dashboard = ref(null)
  const movies = ref([])
  const cinemas = ref([])
  const showtimes = ref([])
  const reviews = ref([])
  const bulkResult = ref(null)
  const editingMovieId = ref(null)
  const editingCinemaId = ref(null)
  const editingShowtimeId = ref(null)
  const movieForm = reactive(blankMovie())
  const cinemaForm = reactive(blankCinema())
  const roomForm = reactive({ cinemaId: '', name: '', capacity: 64, formats: '2D' })
  const schedule = reactive({
    movieIds: [],
    roomIds: [],
    startDate: localDate(new Date()),
    days: 7,
    times: ['10:00', '16:00', '19:00'],
    format: '2D',
    language: 'Estonian',
    price: 9.5,
  })
  const showtimeForm = reactive({ startsAt: '', price: 9, format: '', language: '' })
  const allRooms = computed(() => cinemas.value.flatMap(cinema =>
    cinema.rooms.map(room => ({ ...room, cinemaName: cinema.name })),
  ))
  const unsupportedRooms = computed(() => allRooms.value.filter(room =>
    schedule.roomIds.includes(room.id) && !roomSupportsFormat(room, schedule.format),
  ))

  onMounted(loadData)

  function blankMovie () {
    return {
      title: '', description: '', durationMin: 120, basePrice: 9.5, rating: 0,
      posterSmall: '', banner: '', trailer: '', genre: '', language: '',
      ageRating: '12', status: 'IN_THEATERS',
    }
  }

  function usePosterFallback (event) {
    const image = event.currentTarget
    const fallbackUrl = new URL(posterFallback, window.location.href).href
    if (image.src !== fallbackUrl) image.src = posterFallback
  }

  function blankCinema () {
    return { name: '', address: '', city: '', phone: '', email: '', formats: '2D' }
  }

  function authHeaders (json = false) {
    const headers = { Authorization: `Bearer ${localStorage.getItem('token')}` }
    if (json) headers['Content-Type'] = 'application/json'
    return headers
  }

  async function api (path, options = {}) {
    const response = await fetch(`${API_URL}${path}`, {
      ...options,
      headers: { ...authHeaders(Boolean(options.body)), ...options.headers },
    })
    if (!response.ok) {
      const data = await response.json().catch(() => ({}))
      throw new Error(data.error || `Päring ebaõnnestus (${response.status})`)
    }
    return response.status === 204 ? null : response.json()
  }

  async function loadData () {
    loading.value = true
    try {
      const [stats, movieList, cinemaList, showtimeList, reviewList] = await Promise.all([
        api('/dashboard'),
        api('/movies'),
        api('/cinemas'),
        api('/admin/showtimes'),
        api('/admin/reviews'),
      ])
      dashboard.value = stats
      movies.value = movieList
      cinemas.value = cinemaList
      showtimes.value = showtimeList
      reviews.value = reviewList
      if (!roomForm.cinemaId && cinemaList.length > 0) roomForm.cinemaId = cinemaList[0].id
    } catch (error) {
      notify(error)
    } finally {
      loading.value = false
    }
  }

  function notify (error, type = 'error') {
    message.value = error instanceof Error ? error.message : String(error)
    messageType.value = type
  }

  function money (value) {
    return Number(value || 0).toFixed(2)
  }

  function roomSupportsFormat (room, format) {
    return room.formats.split(',').map(value => value.trim()).includes(format)
  }

  function localDate (date) {
    const offset = date.getTimezoneOffset() * 60_000
    return new Date(date.getTime() - offset).toISOString().slice(0, 10)
  }

  function dateTime (value) {
    return new Date(value).toLocaleString('et-EE', { dateStyle: 'medium', timeStyle: 'short' })
  }

  function resetMovieForm () {
    editingMovieId.value = null
    Object.assign(movieForm, blankMovie())
  }

  function editMovie (movie) {
    editingMovieId.value = movie.id
    Object.assign(movieForm, blankMovie(), {
      title: movie.title,
      description: movie.description || '',
      durationMin: Number(movie.durationMin),
      basePrice: Number(movie.basePrice),
      rating: Number(movie.rating),
      posterSmall: movie.posterSmall || '',
      banner: movie.banner || '',
      trailer: movie.trailer || '',
      genre: movie.genre || '',
      language: movie.language || '',
      ageRating: movie.ageRating || '12',
      status: movie.status || 'IN_THEATERS',
    })
    tab.value = 'movies'
  }

  async function saveMovie () {
    saving.value = true
    try {
      const path = editingMovieId.value ? `/movies/${editingMovieId.value}` : '/movies'
      await api(path, { method: editingMovieId.value ? 'PUT' : 'POST', body: JSON.stringify(movieForm) })
      notify(editingMovieId.value ? 'Filmi muudatused salvestati.' : 'Film lisati kataloogi.', 'success')
      resetMovieForm()
      await loadData()
    } catch (error) {
      notify(error)
    } finally {
      saving.value = false
    }
  }

  async function deleteMovie (movie) {
    if (!window.confirm(`Kustutan filmi „${movie.title}“?`)) return
    try {
      await api(`/movies/${movie.id}`, { method: 'DELETE' })
      notify('Film kustutati.', 'success')
      await loadData()
    } catch (error) {
      notify(error)
    }
  }

  function resetCinemaForm () {
    editingCinemaId.value = null
    Object.assign(cinemaForm, blankCinema())
  }

  function editCinema (cinema) {
    editingCinemaId.value = cinema.id
    Object.assign(cinemaForm, blankCinema(), cinema)
  }

  async function saveCinema () {
    saving.value = true
    try {
      const path = editingCinemaId.value ? `/cinemas/${editingCinemaId.value}` : '/cinemas'
      await api(path, { method: editingCinemaId.value ? 'PUT' : 'POST', body: JSON.stringify(cinemaForm) })
      notify(editingCinemaId.value ? 'Kino andmed salvestati.' : 'Kino lisati.', 'success')
      resetCinemaForm()
      await loadData()
    } catch (error) {
      notify(error)
    } finally {
      saving.value = false
    }
  }

  async function deleteCinema (cinema) {
    if (!window.confirm(`Kustutan kino „${cinema.name}“?`)) return
    try {
      await api(`/cinemas/${cinema.id}`, { method: 'DELETE' })
      notify('Kino kustutati.', 'success')
      await loadData()
    } catch (error) {
      notify(error)
    }
  }

  async function createRoom () {
    saving.value = true
    try {
      await api(`/cinemas/${roomForm.cinemaId}/rooms`, { method: 'POST', body: JSON.stringify(roomForm) })
      notify('Kinosaal ja kohad loodi.', 'success')
      roomForm.name = ''
      await loadData()
    } catch (error) {
      notify(error)
    } finally {
      saving.value = false
    }
  }

  async function deleteRoom (cinema, room) {
    if (!window.confirm(`Eemaldan saali „${room.name}“?`)) return
    try {
      await api(`/cinemas/${cinema.id}/rooms/${room.id}`, { method: 'DELETE' })
      notify('Kinosaal eemaldati.', 'success')
      await loadData()
    } catch (error) {
      notify(error)
    }
  }

  async function createShowtimes () {
    if (schedule.movieIds.length === 0 || schedule.roomIds.length === 0 || schedule.times.length === 0) {
      notify('Vali vähemalt üks film, saal ja algusaeg.')
      return
    }
    if (unsupportedRooms.value.length > 0) {
      notify('Eemalda formaati mittetoetavad saalid või vali teine formaat.')
      return
    }
    saving.value = true
    bulkResult.value = null
    const dates = Array.from({ length: schedule.days }, (_, index) => {
      const day = new Date(`${schedule.startDate}T12:00:00`)
      day.setDate(day.getDate() + index)
      return localDate(day)
    })
    try {
      bulkResult.value = await api('/showtimes/bulk', {
        method: 'POST',
        body: JSON.stringify({
          movieIds: schedule.movieIds,
          roomIds: schedule.roomIds,
          dates,
          times: schedule.times,
          format: schedule.format,
          language: schedule.language,
          price: schedule.price,
        }),
      })
      notify(`Loodi ${bulkResult.value.created} seanssi.`, 'success')
      await loadData()
    } catch (error) {
      notify(error)
    } finally {
      saving.value = false
    }
  }

  function toLocalInput (value) {
    const date = new Date(value)
    const offset = date.getTimezoneOffset() * 60_000
    return new Date(date.getTime() - offset).toISOString().slice(0, 16)
  }

  function editShowtime (show) {
    editingShowtimeId.value = show.id
    Object.assign(showtimeForm, {
      startsAt: toLocalInput(show.startsAt),
      price: Number(show.price),
      format: show.format,
      language: show.language,
    })
  }

  async function updateShowtime (show) {
    saving.value = true
    const start = new Date(showtimeForm.startsAt)
    const end = new Date(start.getTime() + Number(show.movie.durationMin || 120) * 60_000)
    try {
      await api(`/admin/showtimes/${show.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          startsAt: start.toISOString(),
          endsAt: end.toISOString(),
          format: showtimeForm.format,
          language: showtimeForm.language,
          price: showtimeForm.price,
        }),
      })
      editingShowtimeId.value = null
      notify('Seans salvestati.', 'success')
      await loadData()
    } catch (error) {
      notify(error)
    } finally {
      saving.value = false
    }
  }

  async function deleteShowtime (show) {
    if (!window.confirm(`Kustutan seansi „${show.movie.title}“?`)) return
    try {
      await api(`/admin/showtimes/${show.id}`, { method: 'DELETE' })
      notify('Seanss kustutati.', 'success')
      await loadData()
    } catch (error) {
      notify(error)
    }
  }

  async function deleteReview (review) {
    if (!window.confirm(`Kustutan arvustuse kasutajalt „${review.user?.name || review.user?.email || 'Kasutaja'}“?`)) return
    try {
      await api(`/admin/reviews/${review.id}`, { method: 'DELETE' })
      notify('Arvustus kustutati.', 'success')
      await loadData()
    } catch (error) {
      notify(error)
    }
  }
</script>

<style scoped>
.admin-page{min-height:100vh;background:#0b0b0e;color:#f7f7fa;padding:38px max(20px,5vw) 80px}
.admin-heading,.section-heading{display:flex;align-items:center;justify-content:space-between;gap:14px}
.admin-heading{margin-bottom:24px}.admin-heading h1{font-size:clamp(28px,4vw,40px);margin:7px 0}
.eyebrow{font-size:11px;letter-spacing:.15em;font-weight:900;color:#ff6470;margin:0 0 7px}
.stats-grid{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:12px;margin:20px 0}
.stats-grid article,.panel{background:#17171b;border:1px solid #2d2d34;border-radius:16px}
.stats-grid article{padding:16px;display:grid;gap:8px}.stats-grid span{font-size:12px;color:#a6a6b0}.stats-grid strong{font-size:22px}
.tabs{display:flex;gap:8px;overflow-x:auto;margin:22px 0}
.tabs button,.secondary-button,.text-button,.danger-button{border:1px solid #393941;background:#202025;color:#eee;border-radius:9px;padding:10px 13px;cursor:pointer}
.tabs button.active{background:#ff4353;border-color:#ff4353;color:#fff}
.admin-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:18px;align-items:start}
.panel{padding:22px}.panel h2{font-size:20px;margin:3px 0 16px}.section-heading{margin-bottom:16px}
.form-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}
.form-grid label,.schedule-fields label{display:grid;gap:7px;color:#c5c5ce;font-size:13px}
input,textarea,select{width:100%;padding:11px 12px;border:1px solid #414149;border-radius:9px;background:#222227;color:#f4f4f7;font:inherit;min-width:0}
input[type=checkbox]{width:auto;accent-color:#ff4353}textarea{resize:vertical}.span-two{grid-column:span 2}
small,.muted{color:#9999a4;line-height:1.45}.primary-button{background:#ff4353;color:#fff;border:0;border-radius:10px;padding:12px 16px;font-weight:800;cursor:pointer}
.primary-button:disabled{opacity:.55;cursor:wait}.text-button{background:transparent;border-color:transparent;color:#ff8c95;padding:7px 9px}.danger-button{width:32px;height:32px;padding:0;color:#ff8891;background:#351a1d;border-color:#663137;font-size:20px}
.item-list{display:grid;gap:9px;max-height:720px;overflow:auto}
.list-item,.cinema-item{display:flex;align-items:center;gap:10px;background:#202025;border:1px solid #323239;border-radius:11px;padding:10px}
.list-item img{width:40px;height:55px;object-fit:cover;border-radius:5px}
.item-main{flex:1;min-width:0;display:grid;gap:5px}.item-main strong{overflow-wrap:anywhere}.item-main small{font-size:12px}
.cinema-item{display:block;padding:14px}.cinema-item .section-heading{margin:0}.cinema-item .section-heading>div{flex:1;display:grid;gap:4px}
.room-list{margin-top:12px;border-top:1px solid #38383f;padding-top:8px;display:grid;gap:4px}
.room-list>div{display:flex;justify-content:space-between;align-items:center;gap:8px;color:#bdbdc6;font-size:12px}
hr{border:0;border-top:1px solid #36363d;margin:24px 0}
.notice{position:sticky;top:10px;z-index:3;display:flex;justify-content:space-between;align-items:center;gap:16px;background:#173a2f;border:1px solid #26765a;color:#c5f3df;border-radius:10px;padding:12px 15px;margin-bottom:15px}
.notice-error{background:#3a1c20;border-color:#85343c;color:#ffd3d6}.notice button{border:0;background:transparent;color:inherit;font-size:20px;cursor:pointer}
.schedule-form{display:grid;gap:18px}.schedule-form fieldset{border:1px solid #393941;border-radius:11px;padding:14px}.schedule-form legend{padding:0 7px;color:#ddd;font-weight:700}
.choice-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:7px;max-height:220px;overflow:auto}
.choice{display:flex;align-items:flex-start;gap:8px;color:#c5c5ce;font-size:13px;padding:7px;background:#212126;border-radius:7px}
.choice>span{display:grid;gap:3px}.unsupported-room{border:1px solid #85434a}.format-warning{color:#ffabb1;background:#351a1d;padding:11px;border-radius:8px}.conflict-list{margin:8px 0 0;padding-left:20px;line-height:1.6;font-size:13px}
.time-options{display:flex;flex-wrap:wrap;gap:8px}.time-options .choice{align-items:center}
.schedule-fields{grid-template-columns:repeat(3,minmax(0,1fr))}
.bulk-result{margin:16px 0;color:#b8f0d7;background:#173a2f;padding:12px;border-radius:9px}
.list-heading{border-top:1px solid #36363d;margin-top:30px;padding-top:24px}.showtime-list{max-height:640px}
.showtime-item{align-items:flex-start}.edit-showtime{width:100%;display:grid;gap:13px}.edit-showtime .form-grid{margin-top:8px}
.actions{display:flex;gap:9px}.actions>*{flex:1}
.empty{text-align:center;padding:35px;color:#aaa}
.reviews-admin-list{max-height:560px}.review-admin-item{display:flex;align-items:flex-start;gap:12px;background:#202025;border:1px solid #323239;border-radius:11px;padding:14px}
.review-admin-item p{margin:8px 0;color:#d1d1d8;line-height:1.5;white-space:pre-wrap}
@media(max-width:940px){.admin-grid{grid-template-columns:1fr}.stats-grid{grid-template-columns:repeat(3,1fr)}}
@media(max-width:600px){.admin-page{padding:24px 13px 55px}.panel{padding:16px}.stats-grid{grid-template-columns:repeat(2,1fr)}.form-grid,.schedule-fields{grid-template-columns:1fr}.span-two{grid-column:auto}.showtime-item{flex-wrap:wrap}.showtime-item .item-main{flex-basis:100%}}
</style>
