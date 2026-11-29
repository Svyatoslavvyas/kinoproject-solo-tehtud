<template>
  <main class="checkout-page">
    <div v-if="loading" class="checkout-state">Broneeringu andmete laadimine...</div>
    <section v-else-if="error" class="checkout-state error-state">
      <h1>Broneering pole saadaval</h1>
      <p role="alert">{{ error }}</p>
      <button class="retry-button" :disabled="loading" @click="loadTicket">
        {{ loading ? 'Laadin...' : 'Proovi uuesti' }}
      </button>
      <router-link class="primary-button" to="/">Tagasi filmide juurde</router-link>
    </section>
    <section v-else-if="ticket" class="checkout-shell">
      <div class="checkout-header">
        <router-link class="brand" to="/">🎬 Kino</router-link>
        <span class="secure-label">Turvaline tellimus</span>
      </div>

      <div v-if="ticket.status === 'PAID'" class="confirmation-card">
        <div class="success-icon">✓</div>
        <p class="eyebrow">MAKSE KINNITATUD</p>
        <h1>Piletid on sinu!</h1>
        <p class="muted">Broneeringu kinnitus on loodud sinu kontole.</p>
        <BookingDetails :ticket="ticket" />
        <div class="reference">
          <span>Broneeringu number</span>
          <strong>{{ ticket.publicId }}</strong>
          <div class="paid-details">
            <span>Makstud</span>
            <strong>{{ formatPrice(ticket.totalPrice) }} € · {{ paymentMethodLabel(ticket.paymentMethod) }}</strong>
          </div>
        </div>
        <button class="print-button print-hide" @click="printTicket">Prindi pilet</button>
        <router-link class="primary-button wide-button print-hide" to="/">Tagasi kinno</router-link>
      </div>

      <div v-else-if="ticket.status === 'CANCELLED'" class="confirmation-card">
        <p class="eyebrow">BRONEERING TÜHISTATUD</p>
        <h1>Kohti enam ei hoita</h1>
        <p class="muted">Vali seanss ja kohad uuesti, et jätkata.</p>
        <p v-if="paymentError" class="payment-error" role="alert">{{ paymentError }}</p>
        <router-link
          class="primary-button wide-button"
          :to="ticket.showtime?.movie?.id ? `/movie-select/${ticket.showtime.movie.id}` : '/'"
        >
          Vali uus seanss
        </router-link>
      </div>

      <div v-else class="checkout-grid">
        <section class="payment-card">
          <p class="eyebrow">VIIMANE SAMM</p>
          <h1>Maksa ja kinnita broneering</h1>
          <p class="muted">Vali makseviis. Broneering aegub 15 minutit pärast valmimist.</p>
          <div aria-live="polite" class="hold-countdown" :class="{ urgent: holdSeconds <= 60 }" role="timer">
            <span>Kohtade hoidmise aeg</span>
            <strong>{{ formatCountdown(holdSeconds) }}</strong>
          </div>

          <div class="method-list">
            <button
              class="method-option"
              :class="{ active: paymentMethod === 'DEMO_BANK' }"
              @click="paymentMethod = 'DEMO_BANK'"
            >
              <span class="method-icon">↗</span>
              <span><strong>Internetipank</strong><small>Demo-makse pangalingi kaudu</small></span>
              <i>{{ paymentMethod === 'DEMO_BANK' ? '●' : '○' }}</i>
            </button>
            <button
              class="method-option"
              :class="{ active: paymentMethod === 'DEMO_CARD' }"
              @click="paymentMethod = 'DEMO_CARD'"
            >
              <span class="method-icon">▰</span>
              <span><strong>Kaart</strong><small>Visa / Mastercard · demo-makse</small></span>
              <i>{{ paymentMethod === 'DEMO_CARD' ? '●' : '○' }}</i>
            </button>
          </div>

          <div class="demo-notice">
            See on õppeprojekti makse-demo. Päris pangamakse ega kaardiandmeid ei töödelda.
          </div>

          <p v-if="paymentError" class="payment-error" role="alert">{{ paymentError }}</p>
          <button class="pay-button" :disabled="paying || holdSeconds <= 0" @click="pay">
            {{ paying ? 'Makse töötlemine...' : `Maksa ${formatPrice(ticket.totalPrice)} €` }}
          </button>
          <button class="cancel-button" :disabled="paying" @click="cancelBooking">Tühista broneering</button>
        </section>

        <aside class="order-card">
          <p class="eyebrow">SINU TELLIMUS</p>
          <BookingDetails :ticket="ticket" />
          <div class="price-row"><span>Piletid ({{ ticket.seats.length }})</span><strong>{{ formatPrice(ticket.totalPrice) }} €</strong></div>
          <div class="price-row total-row"><span>Kokku</span><strong>{{ formatPrice(ticket.totalPrice) }} €</strong></div>
          <small class="hold-note">Broneering {{ ticket.publicId }} · makse tegemiseks on aega 15 minutit broneerimise hetkest</small>
        </aside>
      </div>
    </section>
  </main>
</template>

<script setup>
  import { defineComponent, h, onBeforeUnmount, onMounted, ref } from 'vue'
  import { useRoute } from 'vue-router'
  import { API_URL } from '@/config'

  const route = useRoute()
  const ticket = ref(null)
  const loading = ref(true)
  const paying = ref(false)
  const error = ref('')
  const paymentError = ref('')
  const paymentMethod = ref('DEMO_BANK')
  const holdSeconds = ref(0)
  let holdTimer
  let expiryCheckStarted = false
  const token = () => localStorage.getItem('token')

  const BookingDetails = defineComponent({
    props: { ticket: { type: Object, required: true } },
    setup (props) {
      return () => {
        const showtime = props.ticket.showtime
        const cinema = showtime.room.cinema
        return h('div', { class: 'booking-details' }, [
          h('h2', props.ticket.showtime.movie.title),
          h('p', `${cinema.name} · ${cinema.address || cinema.location}`),
          h('p', `${new Date(showtime.startsAt).toLocaleString('et-EE', { dateStyle: 'medium', timeStyle: 'short' })}`),
          h('p', `${showtime.room.name} · ${showtime.format} · ${showtime.language}`),
          h('p', `Kohad: ${props.ticket.seats.map(item => `${item.seat.row}${item.seat.number}`).join(', ')}`),
        ])
      }
    },
  })

  onMounted(loadTicket)
  onBeforeUnmount(() => window.clearInterval(holdTimer))

  async function loadTicket () {
    loading.value = true
    error.value = ''
    const publicId = String(route.query.booking || '')
    if (!token() || !publicId) {
      error.value = 'Logi sisse ja ava broneeringu makselink uuesti.'
      loading.value = false
      return
    }
    try {
      const response = await fetch(`${API_URL}/tickets/${encodeURIComponent(publicId)}`, {
        headers: { Authorization: `Bearer ${token()}` },
      })
      const data = await response.json()
      if (response.status === 410) {
        ticket.value = data.ticket
        paymentError.value = '15-minutiline makseaeg sai läbi. Vali uue broneeringu tegemiseks seanss ja kohad uuesti.'
        return
      }
      if (!response.ok) throw new Error(data.error || 'Broneeringut ei leitud.')
      ticket.value = data
      if (data.status === 'PENDING') startHoldTimer(data.createdAt)
    } catch (requestError) {
      error.value = requestError instanceof Error ? requestError.message : 'Broneeringut ei saanud laadida.'
    } finally {
      loading.value = false
    }
  }

  function formatPrice (value) {
    return Number(value).toFixed(2)
  }

  function startHoldTimer (createdAt) {
    window.clearInterval(holdTimer)
    expiryCheckStarted = false
    const expiresAt = new Date(createdAt).getTime() + 15 * 60 * 1000
    const updateRemaining = () => {
      holdSeconds.value = Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000))
      if (holdSeconds.value === 0 && !expiryCheckStarted) {
        expiryCheckStarted = true
        window.clearInterval(holdTimer)
        loadTicket()
      }
    }
    updateRemaining()
    if (holdSeconds.value > 0) holdTimer = window.setInterval(updateRemaining, 1000)
  }

  function formatCountdown (seconds) {
    const minutes = Math.floor(seconds / 60).toString().padStart(2, '0')
    const remainder = (seconds % 60).toString().padStart(2, '0')
    return `${minutes}:${remainder}`
  }

  function paymentMethodLabel (method) {
    return method === 'DEMO_CARD' ? 'Kaardi demo-makse' : 'Internetipanga demo-makse'
  }

  function printTicket () {
    window.print()
  }

  async function pay () {
    paying.value = true
    paymentError.value = ''
    try {
      const response = await fetch(`${API_URL}/tickets/${encodeURIComponent(ticket.value.publicId)}/pay`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token()}`,
        },
        body: JSON.stringify({ paymentMethod: paymentMethod.value }),
      })
      const data = await response.json()
      if (response.status === 410) {
        ticket.value.status = 'CANCELLED'
        paymentError.value = '15-minutiline makseaeg sai läbi. Vali uue broneeringu tegemiseks seanss ja kohad uuesti.'
        return
      }
      if (!response.ok) throw new Error(data.error || 'Makse ebaõnnestus.')
      ticket.value = data
      window.clearInterval(holdTimer)
    } catch (requestError) {
      try {
        const statusResolved = await refreshPaymentStatus()
        if (statusResolved) return
        paymentError.value = requestError instanceof Error ? requestError.message : 'Makse ebaõnnestus.'
      } catch {
        paymentError.value = 'Makse tulemust ei õnnestunud kinnitada. Kontrolli pileteid enne uue makse proovimist.'
      }
    } finally {
      paying.value = false
    }
  }

  async function refreshPaymentStatus () {
    const response = await fetch(`${API_URL}/tickets/${encodeURIComponent(ticket.value.publicId)}`, {
      headers: { Authorization: 'Bearer ' + token() },
    })
    const data = await response.json()
    if (response.status === 410) {
      ticket.value = data.ticket
      paymentError.value = '15-minutiline makseaeg sai läbi. Vali uue broneeringu tegemiseks seanss ja kohad uuesti.'
      window.clearInterval(holdTimer)
      return true
    }
    if (!response.ok) throw new Error(data.error || 'Broneeringu staatust ei saanud kontrollida.')
    if (data.status !== 'PAID') return false
    ticket.value = data
    window.clearInterval(holdTimer)
    return true
  }

  async function cancelBooking () {
    if (!window.confirm('Kas soovid broneeringu tühistada?')) return
    paying.value = true
    try {
      const response = await fetch(`${API_URL}/tickets/${encodeURIComponent(ticket.value.publicId)}/cancel`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token()}` },
      })
      if (!response.ok) {
        const data = await response.json()
        if (response.status === 410) {
          ticket.value.status = 'CANCELLED'
          paymentError.value = '15-minutiline makseaeg sai läbi. Broneering tühistati.'
          return
        }
        throw new Error(data.error || 'Broneeringut ei saanud tühistada.')
      }
      ticket.value.status = 'CANCELLED'
    } catch (requestError) {
      paymentError.value = requestError instanceof Error ? requestError.message : 'Broneeringut ei saanud tühistada.'
    } finally {
      paying.value = false
    }
  }
</script>

<style scoped>
.checkout-page{min-height:100vh;background:#0b0b0e;color:#f8f8fa;padding:42px 20px 70px}
.checkout-shell{max-width:1060px;margin:0 auto}
.checkout-header{display:flex;justify-content:space-between;align-items:center;margin-bottom:32px}
.brand{color:#ff4353;text-decoration:none;font-size:20px;font-weight:900}
.secure-label{color:#a7a7b0;font-size:13px}
.checkout-grid{display:grid;grid-template-columns:minmax(0,1.35fr) minmax(310px,.8fr);gap:22px;align-items:start}
.payment-card,.order-card,.confirmation-card{background:#17171b;border:1px solid #2c2c32;border-radius:20px;padding:28px}
.payment-card h1,.confirmation-card h1{font-size:clamp(28px,4vw,40px);margin:8px 0}
.eyebrow{color:#ff6874;letter-spacing:.14em;font-size:11px;font-weight:900}
.muted{color:#aaaab4;line-height:1.55}
.method-list{display:grid;gap:12px;margin:26px 0 18px}
.method-option{width:100%;display:flex;align-items:center;gap:14px;text-align:left;background:#202025;border:1px solid #393941;color:#fff;border-radius:14px;padding:16px;cursor:pointer}
.method-option.active{border-color:#ff4353;box-shadow:0 0 0 1px #ff4353}
.method-option>span:nth-child(2){flex:1;display:grid;gap:5px}
.method-option small{color:#aaaab4}
.method-option i{font-style:normal;color:#ff5665}
.method-icon{width:40px;height:40px;display:grid;place-items:center;border-radius:11px;background:#303038;color:#fff;font-size:20px}
.demo-notice{border-radius:11px;background:#2c2718;color:#e8d8a4;padding:13px;font-size:13px;line-height:1.5}
.payment-error{color:#ff8b93}
.pay-button,.primary-button{display:block;width:100%;margin-top:20px;border:0;border-radius:12px;padding:15px 20px;background:#ff4353;color:#fff;text-align:center;text-decoration:none;font-weight:900;font-size:16px;cursor:pointer}
.pay-button:disabled{opacity:.6;cursor:wait}
.cancel-button{display:block;margin:15px auto 0;border:0;background:transparent;color:#aaaab4;text-decoration:underline;cursor:pointer;padding:8px}
.booking-details{border-bottom:1px solid #35353b;padding-bottom:18px;margin:18px 0}
.booking-details h2{font-size:21px;margin:0 0 12px}
.booking-details p{margin:7px 0;color:#c5c5ce;font-size:14px;line-height:1.45}
.order-card :deep(.booking-details){margin-top:8px}
.payment-card :deep(.booking-details){display:none}
.price-row{display:flex;justify-content:space-between;gap:12px;padding:10px 0;color:#c5c5ce}
.price-row strong{color:#fff}
.total-row{border-top:1px solid #35353b;margin-top:8px;padding-top:17px;font-size:17px}
.hold-note{display:block;color:#888892;line-height:1.5;margin-top:16px}
.confirmation-card{max-width:680px;margin:0 auto;text-align:center}
.success-icon{width:64px;height:64px;border-radius:50%;display:grid;place-items:center;background:#1f946b;margin:0 auto 15px;font-size:34px;font-weight:900}
.confirmation-card .booking-details{text-align:left}
.reference{background:#222228;border-radius:12px;padding:14px;display:grid;gap:7px;color:#aaaab4;font-size:12px}
.reference strong{color:#fff;font-family:monospace;font-size:15px;overflow-wrap:anywhere}
.wide-button{margin-top:18px}
.checkout-state{max-width:600px;margin:12vh auto 0;text-align:center;color:#fff;background:#17171b;border-radius:20px;padding:32px}
.error-state p{color:#bbb}
.retry-button{display:block;margin:16px auto 0;padding:12px 18px;border:1px solid #484850;border-radius:10px;background:#25252b;color:#fff;font-weight:800;cursor:pointer}
.retry-button:disabled{opacity:.6;cursor:wait}
.hold-countdown{display:flex;justify-content:space-between;align-items:center;margin:20px 0 4px;padding:13px 15px;border:1px solid #554729;border-radius:11px;background:#282316;color:#e8d8a4}
.hold-countdown strong{font-variant-numeric:tabular-nums;font-size:20px;letter-spacing:.08em}
.hold-countdown.urgent{border-color:#87343d;background:#351a1d;color:#ff9ca4;animation:pulse 1.5s ease-in-out infinite}
.print-button{display:block;width:100%;margin-top:20px;padding:13px;border:1px solid #4b4b55;border-radius:10px;background:#25252b;color:#fff;font-size:15px;font-weight:800;cursor:pointer}
.paid-details{display:flex;justify-content:space-between;gap:12px;border-top:1px solid #444;padding-top:10px;color:#c5c5ce}
.paid-details strong{color:#fff;text-align:right}
@keyframes pulse{50%{box-shadow:0 0 0 3px #ff435333}}
@media(max-width:760px){.checkout-grid{grid-template-columns:1fr}.payment-card,.order-card,.confirmation-card{padding:21px}.checkout-page{padding:24px 14px}.checkout-header{margin-bottom:20px}}
@media print{
  @page{margin:16mm}
  :global(body),:global(.v-application){background:#fff!important}
  :global(.v-app-bar),.checkout-header,.print-hide{display:none!important}
  .checkout-page{min-height:0;padding:0;background:#fff;color:#111}
  .checkout-shell{max-width:none}
  .confirmation-card{max-width:none;margin:0;padding:25px;background:#fff;border:2px solid #222;border-radius:0;color:#111;box-shadow:none}
  .confirmation-card .muted,.booking-details p,.paid-details,.reference{color:#333}
  .booking-details,.reference{border-color:#aaa}
  .booking-details h2,.reference strong,.paid-details strong{color:#111}
  .eyebrow{color:#333}.success-icon{background:#e5e5e5;color:#111}
}
</style>
