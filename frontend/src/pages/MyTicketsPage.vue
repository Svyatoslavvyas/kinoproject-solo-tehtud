<template>
  <main class="tickets-page">
    <header class="page-heading">
      <div>
        <p class="eyebrow">SINU KINOKONTO</p>
        <h1>Minu piletid ja broneeringud</h1>
        <p class="muted">Siit leiad makstud piletid ja pooleliolevad broneeringud.</p>
      </div>
      <button class="refresh-button" :disabled="loading" @click="loadTickets">Värskenda</button>
    </header>

    <p v-if="error" class="notice notice-error" role="alert">{{ error }}</p>
    <p v-if="message" class="notice" role="status">{{ message }}</p>
    <div v-if="!loading && tickets.length > 0" class="ticket-filters">
      <div aria-label="Filtreeri broneeringuid" class="filter-options" role="group">
        <button
          v-for="filter in filters"
          :key="filter.id"
          :class="{ active: activeFilter === filter.id }"
          @click="activeFilter = filter.id"
        >
          {{ filter.label }} <span>{{ filterCount(filter.id) }}</span>
        </button>
      </div>
      <label class="search-field">
        <span class="sr-only">Otsi broneeringuid</span>
        <input v-model.trim="searchQuery" placeholder="Otsi filmi, kino või broneeringu järgi" type="search">
      </label>
    </div>
    <div v-if="loading" class="empty-state">Laadin sinu broneeringuid...</div>
    <div v-else-if="error && tickets.length === 0" class="empty-state">
      <h2 role="alert">Broneeringuid ei saanud laadida</h2>
      <p>Kontrolli ühendust ja proovi uuesti. Sinu piletite andmeid pole muudetud.</p>
      <button class="refresh-button" :disabled="loading" @click="loadTickets">Proovi uuesti</button>
    </div>
    <div v-else-if="tickets.length === 0" class="empty-state">
      <div class="empty-icon">🎟</div>
      <h2>Broneeringuid veel pole</h2>
      <p>Vali film ja kinoseanss, et osta oma esimene pilet.</p>
      <router-link class="primary-button" to="/">Sirvi filme</router-link>
    </div>

    <section v-else aria-label="Minu broneeringud" class="ticket-list">
      <article v-for="ticket in filteredTickets" :key="ticket.publicId" class="ticket-card">
        <div class="ticket-main">
          <div class="ticket-topline">
            <p class="eyebrow">BRONEERING {{ ticket.publicId }}</p>
            <span class="status" :class="`status-${ticket.status.toLowerCase()}`">{{ statusLabel(ticket.status) }}</span>
          </div>
          <h2>{{ ticket.showtime.movie.title }}</h2>
          <p class="cinema">{{ ticket.showtime.room.cinema.name }} · {{ ticket.showtime.room.cinema.address }}</p>
          <div class="ticket-facts">
            <span><strong>Seanss</strong>{{ dateTime(ticket.showtime.startsAt) }}</span>
            <span><strong>Saal</strong>{{ ticket.showtime.room.name }} · {{ ticket.showtime.format }}</span>
            <span><strong>Kohad</strong>{{ seatNames(ticket) }}</span>
            <span><strong>Broneeritud</strong>{{ dateTime(ticket.createdAt) }}</span>
          </div>
        </div>
        <aside class="ticket-actions">
          <strong class="price">{{ money(ticket.totalPrice) }} €</strong>
          <router-link
            v-if="ticket.status === 'PENDING'"
            class="primary-button"
            :to="{ path: '/payment', query: { booking: ticket.publicId } }"
          >
            Jätka maksmist
          </router-link>
          <router-link
            v-else-if="ticket.status === 'PAID'"
            class="secondary-button"
            :to="{ path: '/payment', query: { booking: ticket.publicId } }"
          >
            Ava pilet
          </router-link>
          <button
            v-if="ticket.status === 'PENDING'"
            class="cancel-button"
            :disabled="cancellingId === ticket.publicId"
            @click="cancelTicket(ticket)"
          >
            {{ cancellingId === ticket.publicId ? 'Tühistan...' : 'Tühista' }}
          </button>
          <small v-if="ticket.status === 'CANCELLED'" class="muted">Kohti enam ei hoita.</small>
        </aside>
      </article>
      <div v-if="filteredTickets.length === 0" class="empty-state filter-empty">
        <h2>Broneeringuid ei leitud</h2>
        <p>Muuda filtrit või otsingusõna.</p>
        <button class="refresh-button" @click="resetFilters">Kuva kõik broneeringud</button>
      </div>
    </section>
  </main>
</template>

<script setup>
  import { computed, onMounted, ref } from 'vue'
  import { API_URL } from '@/config'

  const tickets = ref([])
  const loading = ref(true)
  const cancellingId = ref('')
  const error = ref('')
  const message = ref('')
  const activeFilter = ref('all')
  const searchQuery = ref('')
  const filters = [
    { id: 'all', label: 'Kõik' },
    { id: 'upcoming', label: 'Tulevased' },
    { id: 'PENDING', label: 'Ootab makset' },
    { id: 'PAID', label: 'Makstud' },
    { id: 'CANCELLED', label: 'Tühistatud' },
  ]
  const filteredTickets = computed(() => {
    const query = searchQuery.value.toLocaleLowerCase('et-EE')
    return tickets.value
      .filter(ticket => {
        if (activeFilter.value === 'upcoming') {
          return ['PAID', 'PENDING'].includes(ticket.status) && new Date(ticket.showtime.startsAt) >= new Date()
        }
        return activeFilter.value === 'all' || ticket.status === activeFilter.value
      })
      .filter(ticket => {
        if (!query) return true
        const searchable = [
          ticket.showtime.movie.title,
          ticket.showtime.room.cinema.name,
          ticket.showtime.room.cinema.address,
          ticket.publicId,
          seatNames(ticket),
        ].join(' ').toLocaleLowerCase('et-EE')
        return searchable.includes(query)
      })
      .toSorted((first, second) => new Date(first.showtime.startsAt) - new Date(second.showtime.startsAt))
  })

  onMounted(loadTickets)

  function authHeaders () {
    return { Authorization: `Bearer ${localStorage.getItem('token')}` }
  }

  async function loadTickets () {
    loading.value = true
    error.value = ''
    try {
      const response = await fetch(`${API_URL}/tickets`, { headers: authHeaders() })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Broneeringuid ei saanud laadida.')
      tickets.value = data
    } catch (requestError) {
      error.value = requestError instanceof Error ? requestError.message : 'Broneeringuid ei saanud laadida.'
    } finally {
      loading.value = false
    }
  }

  async function cancelTicket (ticket) {
    if (!window.confirm(`Kas soovid broneeringu ${ticket.publicId} tühistada?`)) return
    cancellingId.value = ticket.publicId
    error.value = ''
    message.value = ''
    try {
      const response = await fetch(`${API_URL}/tickets/${encodeURIComponent(ticket.publicId)}/cancel`, {
        method: 'POST',
        headers: authHeaders(),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Broneeringut ei saanud tühistada.')
      message.value = 'Broneering tühistati. Kohad on nüüd teistele kinokülastajatele saadaval.'
      await loadTickets()
    } catch (requestError) {
      error.value = requestError instanceof Error ? requestError.message : 'Broneeringut ei saanud tühistada.'
    } finally {
      cancellingId.value = ''
    }
  }

  function statusLabel (status) {
    return {
      PENDING: 'Ootab makset',
      PAID: 'Makstud',
      CANCELLED: 'Tühistatud',
    }[status] || status
  }

  function filterCount (filterId) {
    if (filterId === 'all') return tickets.value.length
    if (filterId === 'upcoming') {
      return tickets.value.filter(ticket =>
        ['PAID', 'PENDING'].includes(ticket.status) && new Date(ticket.showtime.startsAt) >= new Date(),
      ).length
    }
    return tickets.value.filter(ticket => ticket.status === filterId).length
  }

  function resetFilters () {
    activeFilter.value = 'all'
    searchQuery.value = ''
  }

  function seatNames (ticket) {
    return ticket.seats.map(item => `${item.seat.row}${item.seat.number}`).join(', ')
  }

  function dateTime (value) {
    return new Date(value).toLocaleString('et-EE', { dateStyle: 'medium', timeStyle: 'short' })
  }

  function money (value) {
    return Number(value || 0).toFixed(2)
  }
</script>

<style scoped>
.tickets-page{min-height:100vh;background:#0b0b0e;color:#f8f8fa;padding:42px max(16px,5vw) 80px}
.page-heading{max-width:1120px;margin:0 auto 26px;display:flex;align-items:center;justify-content:space-between;gap:15px}
.page-heading h1{font-size:clamp(28px,4vw,40px);margin:7px 0}.eyebrow{color:#ff6874;font-size:11px;letter-spacing:.14em;font-weight:900;margin:0 0 7px}
.muted{color:#a7a7b0;line-height:1.5}.refresh-button,.secondary-button,.cancel-button{display:inline-block;text-decoration:none;text-align:center;padding:11px 14px;border:1px solid #44444d;border-radius:10px;background:#222227;color:#f3f3f5;cursor:pointer}
.ticket-list{max-width:1120px;margin:0 auto;display:grid;gap:14px}
.ticket-card{display:grid;grid-template-columns:minmax(0,1fr) 190px;gap:24px;padding:22px;background:#17171b;border:1px solid #2e2e35;border-radius:17px}
.ticket-topline{display:flex;align-items:center;justify-content:space-between;gap:12px}.ticket-topline .eyebrow{overflow-wrap:anywhere}
.status{padding:6px 10px;border-radius:999px;font-size:12px;font-weight:800;white-space:nowrap}
.status-paid{background:#173a2f;color:#a8eacb}.status-pending{background:#3a3019;color:#f1d78f}.status-cancelled{background:#352126;color:#e5a5aa}
.ticket-main h2{margin:8px 0;font-size:23px}.cinema{color:#c3c3cc;margin:0 0 16px}
.ticket-facts{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
.ticket-facts span{display:grid;gap:4px;color:#c6c6ce;font-size:13px}.ticket-facts strong{font-size:11px;color:#92929d;text-transform:uppercase;letter-spacing:.05em}
.ticket-actions{display:flex;flex-direction:column;justify-content:center;align-items:stretch;gap:10px;border-left:1px solid #33333a;padding-left:22px}
.price{font-size:23px;text-align:right}.primary-button{background:#ff4353;color:#fff;text-decoration:none;text-align:center;padding:12px;border-radius:10px;font-weight:900}.secondary-button{color:#ffd9dc;border-color:#65333a;background:#2c1b1e}
.cancel-button{background:transparent;color:#aaaab4;border-color:#404048}.cancel-button:disabled,.refresh-button:disabled{opacity:.55;cursor:wait}
.empty-state{max-width:1120px;margin:35px auto;padding:40px 22px;background:#17171b;border:1px solid #2e2e35;border-radius:17px;text-align:center;color:#aaaab4}
.empty-state h2{color:#fff}.empty-icon{font-size:42px}.empty-state .primary-button{display:inline-block;margin-top:12px}
.notice{max-width:1120px;margin:0 auto 14px;padding:12px 15px;border-radius:10px;background:#173a2f;color:#b8f0d7}.notice-error{background:#3a1c20;color:#ffd3d6}
.ticket-filters{max-width:1120px;margin:0 auto 18px;display:grid;grid-template-columns:1fr minmax(240px,340px);gap:12px}
.filter-options{display:flex;flex-wrap:wrap;gap:7px}.filter-options button{display:flex;align-items:center;gap:8px;padding:9px 11px;border:1px solid #393941;border-radius:9px;background:#1a1a1f;color:#c8c8d0;cursor:pointer}
.filter-options button.active{border-color:#ff4353;background:#321b20;color:#fff}.filter-options span{min-width:20px;text-align:center;padding:2px 5px;border-radius:999px;background:#303038;font-size:11px}
.search-field input{width:100%;padding:11px 12px;border:1px solid #393941;border-radius:9px;background:#1a1a1f;color:#fff}
.sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
.filter-empty{grid-column:1/-1}
@media(max-width:700px){.tickets-page{padding:26px 13px 55px}.page-heading{align-items:flex-start}.ticket-card{grid-template-columns:1fr;padding:17px;gap:16px}.ticket-actions{border-left:0;border-top:1px solid #33333a;padding:15px 0 0;display:grid;grid-template-columns:1fr 1fr}.price{grid-column:span 2;text-align:left}.ticket-actions small{grid-column:span 2}}
@media(max-width:700px){.ticket-filters{grid-template-columns:1fr}.search-field{order:-1}}
@media(max-width:430px){.ticket-topline{align-items:flex-start;flex-direction:column}.ticket-facts{grid-template-columns:1fr}.page-heading h1{font-size:28px}.refresh-button{padding:9px}.filter-options{display:grid;grid-template-columns:repeat(2,minmax(0,1fr))}}
</style>
