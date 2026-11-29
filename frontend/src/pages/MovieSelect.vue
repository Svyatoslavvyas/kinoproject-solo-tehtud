<template>
  <main class="booking-page">
    <div v-if="loading" class="state">Laadin seanseid...</div>
    <template v-else>
      <header>
        <button class="back" @click="$router.back()">← Tagasi</button>
        <h1>{{ movie.title || 'Vali kinoseanss' }}</h1>
      </header>
      <section v-if="loadError" class="load-error" role="alert">
        <p>{{ loadError }}</p>
        <button class="retry-button" @click="loadBookingData">Proovi uuesti</button>
      </section>
      <p v-if="bookingError" class="booking-error" role="alert">{{ bookingError }}</p>
      <section class="booking-layout">
        <aside class="showtimes">
          <h2>Vali seanss</h2>
          <label>Kino</label>
          <select v-model="cinemaId" @change="selectCinema">
            <option value="">Kõik kinoid</option>
            <option v-for="cinema in cinemas" :key="cinema.id" :value="cinema.id">{{ cinema.name }}</option>
          </select>
          <label>Kuupäev</label>
          <div class="dates">
            <button
              v-for="date in dates"
              :key="date"
              :class="{ active: selectedDate === date }"
              @click="selectDate(date)"
            >
              <strong>{{ weekday(date) }}</strong>
              <span>{{ shortDate(date) }}</span>
              <small>{{ dateShowtimeCount(date) }} seanssi</small>
            </button>
          </div>
          <div class="time-grid">
            <button v-for="show in filteredShowtimes" :key="show.id" :class="{ active: selectedShow?.id === show.id }" @click="chooseShow(show)">
              <strong>{{ formatTime(show.startsAt) }}</strong>
              <span>{{ show.room.cinema.name }} · {{ show.room.name }} · {{ show.format }}</span>
              <small>{{ show.price }} € alates</small>
            </button>
          </div>
          <p v-if="filteredShowtimes.length === 0" class="empty-state">Selle kino jaoks sellel kuupäeval seansse pole. Vali teine kuupäev või kino.</p>
        </aside>
        <section v-if="selectedShow" class="seat-section">
          <div class="show-summary">
            <div>
              <span class="eyebrow">SEANSS</span>
              <h2>{{ selectedShow.room.cinema.name }}</h2>
              <p>{{ selectedShow.room.cinema.address }}, {{ selectedShow.room.cinema.city }}</p>
            </div>
            <div class="show-details">
              <span><strong>Saal</strong>{{ selectedShow.room.name }}</span>
              <span><strong>Algus</strong>{{ formatTime(selectedShow.startsAt) }}</span>
              <span><strong>Lõpp</strong>{{ formatTime(selectedShow.endsAt) }}</span>
              <span><strong>Formaat</strong>{{ selectedShow.format }}</span>
              <span><strong>Keel</strong>{{ selectedShow.language }}</span>
              <span><strong>Subtiitrid</strong>{{ selectedShow.subtitles || '—' }}</span>
            </div>
          </div>
          <div class="seat-heading">
            <h2>Vali kohad</h2>
            <span v-if="!loadingSeats">{{ availableSeatCount }} vaba kohta</span>
          </div>
          <div class="screen">EKRAAN</div>
          <p v-if="loadingSeats" class="empty-state">Laadin vabade kohtade infot...</p>
          <div v-else-if="seatLoadError" class="load-error" role="alert">
            <p>{{ seatLoadError }}</p>
            <button class="retry-button" @click="chooseShow(selectedShow)">Proovi uuesti</button>
          </div>
          <div v-else class="seat-grid">
            <button
              v-for="seat in seats"
              :key="seat.id"
              class="seat"
              :class="{
                selected: selectedSeats.includes(seat.id),
                taken: takenSeatIds.includes(seat.id),
                vip: seat.type === 'VIP',
                premium: seat.type === 'PREMIUM',
              }"
              :disabled="takenSeatIds.includes(seat.id)"
              :title="`${seat.row}${seat.number} · ${seat.type} · ${seatPrice(seat).toFixed(2)} €`"
              @click="toggleSeat(seat)"
            >
              <span>{{ seat.row }}{{ seat.number }}</span>
              <small>{{ seatPrice(seat).toFixed(2) }} €</small>
            </button>
          </div>
          <div class="legend">
            <span><i class="free" />Vaba</span>
            <span><i class="premium-legend" />Premium / VIP</span>
            <span><i class="chosen" />Valitud</span>
            <span><i class="busy" />Hõivatud</span>
          </div>
        </section>
      </section>
      <footer v-if="selectedShow" class="summary">
        <div>
          <small>{{ selectedSeats.length }} pilet(it) · {{ selectedShow.room.name }}</small>
          <strong>{{ totalPrice.toFixed(2) }} €</strong>
        </div>
        <button :disabled="bookingInProgress || (isLoggedIn && selectedSeats.length === 0)" @click="confirmBooking">
          {{ bookingInProgress ? 'Broneerin...' : !isLoggedIn ? 'Logi sisse' : selectedSeats.length > 0 ? 'Jätka maksmisele' : 'Vali kohad' }}
        </button>
      </footer>
    </template>
  </main>
</template>

<script setup>
  import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
  import { useRoute, useRouter } from 'vue-router'
  import { API_URL } from '@/config'

  const route = useRoute()
  const router = useRouter()
  const movie = ref({ title: '' })
  const showtimes = ref([])
  const cinemas = ref([])
  const cinemaId = ref('')
  const selectedDate = ref('')
  const selectedShow = ref(null)
  const seats = ref([])
  const takenSeatIds = ref([])
  const selectedSeats = ref([])
  const loading = ref(true)
  const loadingSeats = ref(false)
  const loadError = ref('')
  const seatLoadError = ref('')
  const bookingError = ref('')
  const bookingInProgress = ref(false)
  const isLoggedIn = ref(!!localStorage.getItem('token'))
  const dates = computed(() => [...new Set(showtimes.value.map(show => dateKey(show.startsAt)))])
  const filteredShowtimes = computed(() => showtimes.value.filter(show =>
    (!cinemaId.value || String(show.room.cinema.id) === String(cinemaId.value))
    && (!selectedDate.value || dateKey(show.startsAt) === selectedDate.value),
  ))
  const totalPrice = computed(() => {
    const multiplier = selectedSeats.value.reduce((sum, id) => {
      const seat = seats.value.find(item => item.id === id)
      return sum + Number(seat?.priceMultiplier || 0)
    }, 0)
    return Number((Number(selectedShow.value?.price || 0) * multiplier).toFixed(2))
  })
  const availableSeatCount = computed(() =>
    seats.value.filter(seat => !takenSeatIds.value.includes(seat.id)).length,
  )
  let seatRequestId = 0
  let seatRequestController

  onMounted(() => {
    window.addEventListener('kino:auth-changed', updateLoginState)
    loadBookingData()
  })

  onBeforeUnmount(() => {
    window.removeEventListener('kino:auth-changed', updateLoginState)
    seatRequestController?.abort()
  })

  function updateLoginState () {
    isLoggedIn.value = !!localStorage.getItem('token')
  }

  async function loadBookingData () {
    loading.value = true
    loadError.value = ''
    try {
      const id = route.params.id
      const [movieResponse, showResponse, cinemaResponse] = await Promise.all([
        fetch(`${API_URL}/movies/${id}`),
        fetch(`${API_URL}/movies/${id}/showtimes`),
        fetch(`${API_URL}/cinemas`),
      ])
      if (!movieResponse.ok || !showResponse.ok || !cinemaResponse.ok) {
        throw new Error('Andmete laadimine ebaõnnestus. Proovi mõne hetke pärast uuesti.')
      }
      movie.value = await movieResponse.json()
      showtimes.value = await showResponse.json()
      cinemas.value = await cinemaResponse.json()
      selectedDate.value = dates.value[0] || ''
    } catch (error) {
      loadError.value = error instanceof Error ? error.message : 'Andmete laadimine ebaõnnestus.'
    } finally {
      loading.value = false
    }
  }

  function selectCinema () {
    selectedShow.value = null
    seats.value = []
    selectedSeats.value = []
    takenSeatIds.value = []
  }

  function selectDate (date) {
    selectedDate.value = date
    selectedShow.value = null
    seats.value = []
    selectedSeats.value = []
    takenSeatIds.value = []
  }

  function dateKey (value) {
    const date = new Date(value)
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const day = String(date.getDate()).padStart(2, '0')
    return `${date.getFullYear()}-${month}-${day}`
  }

  function weekday (date) {
    return new Date(`${date}T12:00:00`).toLocaleDateString('et-EE', { weekday: 'short' })
  }

  function shortDate (date) {
    return new Date(`${date}T12:00:00`).toLocaleDateString('et-EE', { day: 'numeric', month: 'short' })
  }

  function dateShowtimeCount (date) {
    return showtimes.value.filter(show =>
      (!cinemaId.value || String(show.room.cinema.id) === String(cinemaId.value))
      && dateKey(show.startsAt) === date,
    ).length
  }

  function formatTime (value) {
    return new Date(value).toLocaleTimeString('et-EE', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
  }

  function seatPrice (seat) {
    return Number((Number(selectedShow.value?.price || 0) * Number(seat.priceMultiplier || 1)).toFixed(2))
  }

  async function chooseShow (show) {
    selectedShow.value = show
    selectedSeats.value = []
    seats.value = []
    takenSeatIds.value = []
    seatLoadError.value = ''
    seatRequestController?.abort()
    const requestId = ++seatRequestId
    const controller = new AbortController()
    seatRequestController = controller
    loadingSeats.value = true
    try {
      const response = await fetch(`${API_URL}/showtimes/${show.id}`, { signal: controller.signal })
      if (!response.ok) {
        const data = await response.json().catch(() => ({}))
        throw new Error(data.error || 'Kohtade laadimine ebaõnnestus.')
      }
      const detail = await response.json()
      if (requestId !== seatRequestId) return
      seats.value = detail.room.seats
      takenSeatIds.value = detail.tickets.flatMap(ticket =>
        ticket.status === 'CANCELLED'
          ? []
          : ticket.seats.map(item => item.seatId),
      )
    } catch (requestError) {
      if (requestError.name !== 'AbortError' && requestId === seatRequestId) {
        seatLoadError.value = requestError instanceof Error ? requestError.message : 'Kohtade laadimine ebaõnnestus.'
      }
    } finally {
      if (requestId === seatRequestId) {
        loadingSeats.value = false
        seatRequestController = undefined
      }
    }
  }

  function toggleSeat (seat) {
    if (selectedSeats.value.includes(seat.id)) {
      selectedSeats.value = selectedSeats.value.filter(id => id !== seat.id)
    } else {
      selectedSeats.value.push(seat.id)
    }
  }

  async function confirmBooking () {
    if (!isLoggedIn.value) {
      window.dispatchEvent(new Event('kino:open-login'))
      return
    }
    bookingError.value = ''
    bookingInProgress.value = true
    try {
      const response = await fetch(`${API_URL}/tickets`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + localStorage.getItem('token'),
        },
        body: JSON.stringify({
          showtimeId: selectedShow.value.id,
          seatIds: selectedSeats.value,
        }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Broneering ebaõnnestus')
      await router.push({ path: '/payment', query: { booking: data.publicId } })
    } catch (error) {
      bookingError.value = error instanceof Error ? error.message : 'Broneering ebaõnnestus'
      if (/already booked/i.test(bookingError.value)) await chooseShow(selectedShow.value)
    } finally {
      bookingInProgress.value = false
    }
  }
</script>

<style scoped>
.booking-page{min-height:100vh;background:#09090b;color:#fff;padding:28px 5vw 120px}
.back{background:#202024;border:1px solid #34343a;border-radius:10px;color:#fff;cursor:pointer;padding:9px 14px}
header h1{font-size:48px;margin:12px 0 24px}
.booking-layout{display:grid;grid-template-columns:340px minmax(0,1fr);gap:20px}
.showtimes,.seat-section{background:#151518;border:1px solid #27272a;border-radius:18px;padding:22px}
.showtimes select{width:100%;padding:12px;background:#202024;color:#fff;border:1px solid #444;border-radius:10px;margin:8px 0 18px}
.dates{display:flex;gap:8px;overflow-x:auto;padding:2px 2px 10px;scrollbar-color:#555 #19191d}
.dates button,.time-grid button{flex:0 0 auto;border:1px solid #34343a;background:#202024;color:#fff;border-radius:10px;padding:10px;cursor:pointer}
.dates button{min-width:94px;display:grid;gap:4px;text-align:left}
.dates button strong{font-size:14px;text-transform:capitalize}
.dates button span{font-size:13px;color:#ddd}
.dates button small{color:#aaa;font-size:11px}
.dates button.active,.time-grid button.active{background:#ff3b4a;border-color:#ff3b4a}
.time-grid{display:grid;gap:8px;margin-top:10px}
.time-grid button{width:100%;display:grid;grid-template-columns:80px minmax(0,1fr) auto;align-items:center;text-align:left;gap:8px}
.time-grid button span{color:#ddd;font-size:12px}
.time-grid button small{color:#bbb;white-space:nowrap}
.empty-state{margin:18px 0 0;color:#bbb;line-height:1.5}
.show-summary{display:grid;grid-template-columns:minmax(0,1fr) minmax(240px,1.3fr);gap:20px;padding:18px;border:1px solid #333;border-radius:14px;background:linear-gradient(135deg,#242027,#17171a);margin-bottom:20px}
.show-summary .eyebrow{color:#ff7780;letter-spacing:.16em;font-size:11px;font-weight:800}
.show-summary h2{margin:6px 0;font-size:22px}
.show-summary p{margin:0;color:#bbb}
.show-details{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
.show-details span{display:grid;gap:4px;color:#ddd;font-size:13px}
.show-details strong{color:#999;font-size:11px;text-transform:uppercase;letter-spacing:.06em}
.seat-heading{display:flex;align-items:baseline;justify-content:space-between}
.seat-heading h2{margin:0}
.seat-heading span{color:#aaa;font-size:13px}
.screen{width:70%;margin:20px auto 30px;text-align:center;padding:8px;border-top:4px solid #777;border-radius:50%;color:#999;letter-spacing:.18em}
.seat-grid{max-width:700px;margin:auto;display:grid;grid-template-columns:repeat(8,minmax(42px,52px));justify-content:center;gap:10px}
.seat{min-height:50px;border-radius:8px 8px 12px 12px;border:1px solid #505057;background:#35353b;color:#fff;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;line-height:1.1}
.seat small{font-size:9px;color:#ddd}
.seat.premium{border-color:#d6a94f;background:#51401e}
.seat.vip{border-color:#cb7aff;background:#442455}
.seat.selected{background:#ff3b4a;border-color:#ff3b4a;color:#fff}
.seat.taken{background:#111;border:1px solid #333;color:#686870;cursor:not-allowed}
.seat.taken small{color:#686870}
.seat:focus-visible,.dates button:focus-visible,.time-grid button:focus-visible,.summary button:focus-visible,.back:focus-visible{outline:3px solid #ffd15c;outline-offset:2px}
.legend{display:flex;justify-content:center;gap:18px;flex-wrap:wrap;margin-top:24px;color:#ddd;font-size:13px}
.legend i{display:inline-block;width:12px;height:12px;border-radius:3px;margin-right:6px;vertical-align:-1px}
.free{background:#35353b}.premium-legend{background:#51401e}.chosen{background:#ff3b4a}.busy{background:#111;border:1px solid #555}
.summary{position:fixed;z-index:5;left:50%;bottom:18px;transform:translateX(-50%);width:min(700px,90vw);display:flex;justify-content:space-between;align-items:center;background:#fff;color:#111;border-radius:16px;padding:12px 12px 12px 20px;box-shadow:0 12px 35px #0009}
.summary div{display:flex;flex-direction:column}.summary small{color:#555}.summary button{min-height:46px;border:0;border-radius:12px;background:#ff3b4a;color:#fff;font-weight:800;padding:12px 20px;cursor:pointer}.summary button:disabled{background:#686870;color:#eee;cursor:not-allowed}
.booking-error{max-width:900px;margin:12px auto;color:#ff9098;background:#351a1d;border:1px solid #783238;padding:12px 16px;border-radius:10px}
@media(max-width:800px){.booking-layout{grid-template-columns:1fr}.seat-grid{grid-template-columns:repeat(8,minmax(34px,1fr));gap:7px}.seat{min-height:44px}header h1{font-size:34px}.showtimes,.seat-section{padding:16px}.show-summary{grid-template-columns:1fr}.show-details{grid-template-columns:repeat(2,minmax(0,1fr))}}
</style>
