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
      const response = await fetch(`${API_URL}/movies/${encodeURIComponent(route.params.id)}`)
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Filmi andmeid ei saanud laadida.')
      movie.value = data
    } catch (requestError) {
      error.value = requestError instanceof Error ? requestError.message : 'Filmi andmeid ei saanud laadida.'
    } finally {
      loading.value = false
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
@media(max-width:800px){.content{grid-template-columns:1fr;padding:0 14px}.banner-content{padding:25px 16px}.showtimes-section{padding:0 14px}.panel{padding:17px}}
@media(max-width:520px){.showtime-card{display:grid}.showtime-meta{justify-items:start;text-align:left}.banner{min-height:300px}}
</style>
