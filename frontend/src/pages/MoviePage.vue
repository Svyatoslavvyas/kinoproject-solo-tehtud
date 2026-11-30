<template>
  <main class="movie-page">
    <div v-if="loading" class="page-state">Laadin filmi...</div>
    <section v-else-if="error" class="page-state error-state">
      <h1>Filmi ei leitud</h1>
      <p>{{ error }}</p>
      <router-link to="/">Tagasi filmide juurde</router-link>
    </section>
    <template v-else-if="movie">
      <header class="banner" :style="bannerStyle">
        <div class="banner-shade" />
        <div class="banner-content">
          <router-link class="back-link" to="/">← Kõik filmid</router-link>
          <p class="eyebrow">{{ movie.genre || 'KINOKAVAS' }}</p>
          <h1>{{ movie.title }}</h1>
          <p>{{ movie.durationMin }} min · {{ movie.ageRating || '—' }}+ · {{ movie.language || 'Keel täpsustamata' }}</p>
        </div>
      </header>

      <div class="content">
        <section class="video panel">
          <h2>Filmi treiler</h2>
          <div v-if="youtubeEmbedUrl" class="video-wrapper">
            <iframe
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowfullscreen
              referrerpolicy="strict-origin-when-cross-origin"
              :src="youtubeEmbedUrl"
              :title="`${movie.title} treiler`"
            />
          </div>
          <div v-else-if="directVideoUrl" class="video-wrapper">
            <video controls :poster="movie.posterSmall">
              <source :src="directVideoUrl">
              Sinu brauser ei toeta videot.
            </video>
          </div>
          <div v-else class="trailer-empty">
            <span>▶</span>
            <strong>Treiler pole veel lisatud</strong>
            <p>Administraator saab lisada YouTube'i lingi või videofaili URL-i.</p>
          </div>
        </section>

        <aside class="details panel">
          <p class="eyebrow">FILMI INFO</p>
          <h2>{{ movie.title }}</h2>
          <p><strong>Žanr</strong><span>{{ movie.genre || '—' }}</span></p>
          <p><strong>Kestus</strong><span>{{ movie.durationMin }} min</span></p>
          <p><strong>Keel</strong><span>{{ movie.language || '—' }}</span></p>
          <p><strong>Vanusepiirang</strong><span>{{ movie.ageRating || '—' }}+</span></p>
          <p><strong>Kasutajate hinne</strong><span>★ {{ movie.averageRating || '—' }} <small v-if="movie.reviewCount">({{ movie.reviewCount }} arvustust)</small></span></p>
          <p class="description">{{ movie.description || 'Filmi kirjeldus lisamisel.' }}</p>
          <router-link class="primary-button" :to="`/movie-select/${movie.id}`">Vali seanss ja osta pilet</router-link>
        </aside>
      </div>

      <section class="showtimes-section">
        <div class="section-title"><p class="eyebrow">KINOKAVA</p><h2>Tulevased seansid</h2></div>
        <div v-if="movie.showtimes?.length" class="showtime-grid">
          <article v-for="show in futureShowtimes" :key="show.id" class="showtime-card">
            <div>
              <strong>{{ show.room.cinema.name }}</strong>
              <p>{{ show.room.cinema.address }} · {{ show.room.cinema.city }}</p>
              <p>{{ show.room.name }} · {{ show.format }} · {{ show.language }}</p>
            </div>
            <div class="showtime-meta">
              <strong>{{ dateTime(show.startsAt) }}</strong>
              <span>{{ money(show.price) }} € alates</span>
              <router-link :to="`/movie-select/${movie.id}`">Vali kohad →</router-link>
            </div>
          </article>
        </div>
        <p v-else class="no-showtimes">Hetkel pole sellele filmile tulevasi seansse lisatud.</p>
      </section>

      <section class="reviews-section">
        <div class="section-title">
          <p class="eyebrow">ARVUSTUSED</p>
          <h2>Kasutajate hinnangud</h2>
        </div>

        <form v-if="isLoggedIn" class="review-form panel" @submit.prevent="saveReview">
          <div>
            <label for="review-rating">Hinne</label>
            <select id="review-rating" v-model.number="reviewForm.rating" required>
              <option v-for="value in 10" :key="value" :value="value">{{ value }}/10</option>
            </select>
          </div>
          <label for="review-text">
            Arvustus
            <textarea id="review-text" v-model.trim="reviewForm.text" maxlength="2000" placeholder="Kirjuta oma arvamus..." rows="4" />
          </label>
          <button class="primary-button" :disabled="savingReview">{{ savingReview ? 'Salvestan...' : 'Salvesta arvustus' }}</button>
          <p v-if="reviewMessage" class="review-message" :class="{ error: reviewMessageError }">{{ reviewMessage }}</p>
        </form>
        <p v-else class="login-note">Arvustuse või hinnangu lisamiseks logi sisse.</p>

        <div v-if="reviews.length" class="review-list">
          <article v-for="review in reviews" :key="review.id" class="review-card panel">
            <div class="review-heading">
              <strong>{{ review.user?.name || 'Kasutaja' }}</strong>
              <span>★ {{ review.rating }}/10</span>
            </div>
            <p v-if="review.text">{{ review.text }}</p>
            <small>{{ dateTime(review.createdAt) }}</small>
          </article>
        </div>
        <p v-else class="no-showtimes">Selle filmi kohta pole veel arvustusi.</p>
      </section>
    </template>
  </main>
</template>

<script setup>
  import { computed, onMounted, ref } from 'vue'
  import { useRoute } from 'vue-router'
  import posterFallback from '@/assets/poster1.jpg'
  import { API_URL } from '@/config'

  const route = useRoute()
  const movie = ref(null)
  const loading = ref(true)
  const error = ref('')
  const reviews = ref([])
  const savingReview = ref(false)
  const reviewMessage = ref('')
  const reviewMessageError = ref(false)
  const reviewForm = ref({ rating: 10, text: '' })
  const isLoggedIn = computed(() => Boolean(localStorage.getItem('token')))
  const bannerStyle = computed(() => {
    const image = movie.value?.banner || movie.value?.posterSmall
    return {
      backgroundImage: image
        ? `url("${image}"), url("${posterFallback}")`
        : `url("${posterFallback}")`,
    }
  })
  const youtubeEmbedUrl = computed(() => {
    const raw = movie.value?.trailer
    if (!raw) return ''
    try {
      const url = new URL(raw)
      const host = url.hostname.toLowerCase().replace(/^www\./, '')
      if (host === 'youtu.be') {
        const id = url.pathname.split('/').find(Boolean)
        return id ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}` : ''
      }
      if (!['youtube.com', 'm.youtube.com', 'youtube-nocookie.com'].includes(host)) return ''
      const parts = url.pathname.split('/').filter(Boolean)
      const id = url.pathname === '/watch'
        ? url.searchParams.get('v')
        : (['embed', 'shorts', 'live'].includes(parts[0]) ? parts[1] : null)
      return id ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}` : ''
    } catch {
      return ''
    }
  })
  const directVideoUrl = computed(() => {
    const raw = movie.value?.trailer
    return raw && /\.(mp4|webm|ogg)(\?.*)?$/i.test(raw) ? raw : ''
  })
  const futureShowtimes = computed(() =>
    (movie.value?.showtimes || []).filter(show => new Date(show.startsAt) > new Date()),
  )

  onMounted(loadMovie)

  async function loadMovie () {
    loading.value = true
    error.value = ''
    try {
      const [movieResponse, reviewsResponse] = await Promise.all([
        fetch(`${API_URL}/movies/${encodeURIComponent(route.params.id)}`),
        fetch(`${API_URL}/movies/${encodeURIComponent(route.params.id)}/reviews`)
      ])
      const [data, reviewData] = await Promise.all([movieResponse.json(), reviewsResponse.json()])
      if (!movieResponse.ok) throw new Error(data.error || 'Filmi andmeid ei saanud laadida.')
      if (!reviewsResponse.ok) throw new Error(reviewData.error || 'Arvustusi ei saanud laadida.')
      movie.value = data
      reviews.value = reviewData
      const currentUser = JSON.parse(localStorage.getItem('user') || 'null')
      const ownReview = reviewData.find(review => review.userId === currentUser?.id)
      if (ownReview) reviewForm.value = { rating: ownReview.rating, text: ownReview.text || '' }
    } catch (requestError) {
      error.value = requestError instanceof Error ? requestError.message : 'Filmi andmeid ei saanud laadida.'
    } finally {
      loading.value = false
    }
  }

  async function saveReview () {
    savingReview.value = true
    reviewMessage.value = ''
    reviewMessageError.value = false
    try {
      const response = await fetch(`${API_URL}/movies/${encodeURIComponent(route.params.id)}/reviews`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(reviewForm.value)
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Arvustust ei saanud salvestada.')
      reviewMessage.value = 'Arvustus ja hinne salvestati.'
      await loadMovie()
    } catch (requestError) {
      reviewMessage.value = requestError instanceof Error ? requestError.message : 'Arvustust ei saanud salvestada.'
      reviewMessageError.value = true
    } finally {
      savingReview.value = false
    }
  }

  function dateTime (value) {
    return new Date(value).toLocaleString('et-EE', { dateStyle: 'medium', timeStyle: 'short' })
  }

  function money (value) {
    return Number(value || 0).toFixed(2)
  }
</script>

<style scoped>
.movie-page{min-height:100vh;background:#0b0b0e;color:#f8f8fa;padding-bottom:70px}
.banner{height:min(470px,60vh);min-height:330px;position:relative;background:#25252b center 35%/cover no-repeat;display:flex;align-items:flex-end}
.banner-shade{position:absolute;inset:0;background:linear-gradient(90deg,#09090eed,transparent 90%),linear-gradient(0deg,#0b0b0e,transparent 80%)}
.banner-content{position:relative;max-width:1180px;width:100%;margin:0 auto;padding:35px 24px}
.banner-content h1{font-size:clamp(38px,6vw,68px);margin:8px 0}.banner-content>p:last-child{color:#d1d1d6}
.back-link{color:#fff;text-decoration:none}.eyebrow{color:#ff6772;font-size:11px;letter-spacing:.15em;font-weight:900;margin:0 0 8px}
.content{max-width:1180px;margin:25px auto;padding:0 24px;display:grid;grid-template-columns:minmax(0,1.4fr) minmax(290px,.8fr);gap:20px}
.panel{background:#17171b;border:1px solid #2e2e35;border-radius:17px;padding:22px}
.video h2,.details h2{margin:0 0 16px}.video-wrapper{width:100%;aspect-ratio:16/9;overflow:hidden;border-radius:12px;background:#050505}
.video-wrapper iframe,.video-wrapper video{width:100%;height:100%;border:0}
.trailer-empty{aspect-ratio:16/9;display:grid;align-content:center;justify-items:center;gap:12px;background:radial-gradient(ellipse,#292930,#111114);border-radius:12px;text-align:center;padding:20px}
.trailer-empty>span{display:grid;place-items:center;width:58px;height:58px;border-radius:50%;background:#ff4353;font-size:23px}
.trailer-empty p{max-width:340px;color:#a8a8b2;margin:0;line-height:1.5}
.details>p:not(.eyebrow):not(.description){display:flex;justify-content:space-between;gap:12px;border-bottom:1px solid #33333a;padding:10px 0;margin:0;color:#aaaab4}
.details>p strong{color:#fff}.description{white-space:pre-line;line-height:1.65;color:#c2c2ca;margin:16px 0}
.primary-button{display:block;text-align:center;text-decoration:none;color:#fff;background:#ff4353;padding:13px;border-radius:10px;font-weight:900}
.showtimes-section{max-width:1180px;margin:35px auto;padding:0 24px}.section-title h2{margin:0 0 16px}
.showtime-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:12px}
.showtime-card{display:flex;justify-content:space-between;gap:16px;background:#17171b;border:1px solid #2e2e35;border-radius:13px;padding:16px}
.showtime-card p{color:#a7a7b0;font-size:13px;line-height:1.4;margin:6px 0}
.showtime-meta{display:grid;justify-items:end;align-content:center;gap:6px;text-align:right;white-space:nowrap}
.showtime-meta span{color:#c3c3cc;font-size:13px}.showtime-meta a{color:#ff7480;text-decoration:none;font-size:13px}
.no-showtimes,.page-state{max-width:900px;margin:30px auto;padding:30px;background:#17171b;border-radius:14px;color:#bbb}
.page-state h1,.page-state p{margin-top:0}.error-state a{color:#ff7480}
.reviews-section{max-width:1180px;margin:35px auto;padding:0 24px}.review-form{display:grid;grid-template-columns:120px 1fr auto;align-items:end;gap:14px;margin-bottom:14px}
.review-form label{display:grid;gap:8px;color:#c3c3cc}.review-form select,.review-form textarea{width:100%}
.review-form textarea{resize:vertical}.review-list{display:grid;gap:10px}.review-card p{line-height:1.55;color:#d1d1d8}.review-card small{color:#92929c}
.review-heading{display:flex;justify-content:space-between;gap:12px}.review-heading span{color:#ffb74d;font-weight:900}
.review-message{grid-column:1/-1;color:#86ddb9;margin:0}.review-message.error{color:#ffabb1}.login-note{background:#17171b;border:1px solid #2e2e35;border-radius:12px;padding:16px;color:#bbb}
@media(max-width:800px){.content{grid-template-columns:1fr;padding:0 14px}.banner-content{padding:25px 16px}.showtimes-section{padding:0 14px}.panel{padding:17px}}
@media(max-width:800px){.review-form{grid-template-columns:1fr}.review-form .primary-button{width:100%}}
@media(max-width:520px){.showtime-card{display:grid}.showtime-meta{justify-items:start;text-align:left}.banner{min-height:300px}.reviews-section{padding:0 14px}}
</style>
