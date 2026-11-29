<template>
  <main class="main-page">
    <section class="hero">
      <div>
        <span class="eyebrow">KINO TÄNA</span>
        <h1>Leia oma järgmine <em>suurepärane</em> kinokogemus.</h1>
        <p>Vali film, kino, seanss ja kohad – kõik ühes kohas.</p>
      </div>
      <div class="hero-actions">
        <router-link class="primary" to="/cinemas">Vaata kinoid</router-link>
        <button class="secondary" @click="searchFocus">Otsi filmi</button>
      </div>
    </section>

    <section class="toolbar">
      <input id="movie-search" v-model="search" placeholder="Otsi nime või süžee põhjal...">
      <select v-model="genre">
        <option value="">Kõik žanrid</option>
        <option v-for="item in genres" :key="item">{{ item }}</option>
      </select>
    </section>

    <p v-if="error" class="load-error" role="alert">{{ error }}</p>
    <p v-if="loading" class="load-status" role="status">Laadin filme...</p>
    <section class="movie-grid">
      <article v-for="movie in visibleMovies" :key="movie.id" class="movie-card">
        <router-link :to="`/movie/${movie.id}`">
          <img
            :alt="movie.title"
            :src="movie.posterSmall"
            @error="usePosterFallback"
          >
          <div class="card-content">
            <div class="rating">★ {{ movie.rating || '—' }}</div>
            <h2>{{ movie.title }}</h2>
            <p>{{ movie.genre }}</p>
            <span>{{ movie.durationMin }} min · {{ movie.ageRating }}+</span>
          </div>
        </router-link>
      </article>
    </section>
    <section v-if="!loading && !error && visibleMovies.length === 0" class="empty-state" role="status">
      <h2>Filme ei leitud</h2>
      <p>Muuda otsingut või vali teine žanr.</p>
    </section>
    <button v-if="error" class="retry-button" :disabled="loading" @click="loadMovies">
      {{ loading ? 'Laadin...' : 'Proovi uuesti' }}
    </button>
  </main>
</template>

<script setup>
  import { computed, onBeforeUnmount, ref } from 'vue'
  import posterFallback from '@/assets/poster1.jpg'
  import { API_URL } from '@/config'
  const movies = ref([])
  const search = ref('')
  const genre = ref('')
  const loading = ref(false)
  const error = ref('')
  const genres = ['Action', 'Animation', 'Comedy', 'Drama', 'Sci-fi', 'Thriller', 'Romance']
  let requestId = 0
  let activeRequest
  const visibleMovies = computed(() => {
    const query = search.value.toLocaleLowerCase('et-EE')
    const selectedGenre = genre.value.toLocaleLowerCase('et-EE')
    return movies.value.filter(movie => {
      const searchableText = [movie.title, movie.description]
        .map(value => String(value || '').toLocaleLowerCase('et-EE'))
        .join(' ')
      const matchesSearch = !query || searchableText.includes(query)
      const movieGenre = String(movie.genre || '').toLocaleLowerCase('et-EE')
      const matchesGenre = !selectedGenre || movieGenre.includes(selectedGenre)
      return matchesSearch && matchesGenre
    })
  })

  onBeforeUnmount(() => {
    activeRequest?.abort()
  })

  async function loadMovies () {
    const currentRequestId = ++requestId
    activeRequest?.abort()
    activeRequest = new AbortController()
    loading.value = true
    error.value = ''
    try {
      const response = await fetch(`${API_URL}/movies`, { signal: activeRequest.signal })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Filme ei saanud laadida.')
      if (!Array.isArray(data)) throw new Error('Filmide serverivastus ei olnud korrektne.')
      if (currentRequestId === requestId) movies.value = data
    } catch (requestError) {
      if (requestError.name === 'AbortError' || currentRequestId !== requestId) return
      error.value = requestError instanceof Error ? requestError.message : 'Filme ei saanud laadida.'
    } finally {
      if (currentRequestId === requestId) {
        loading.value = false
        activeRequest = undefined
      }
    }
  }
  function searchFocus () {
    document.querySelector('#movie-search')?.focus()
  }
  function usePosterFallback (event) {
    const image = event.currentTarget
    const fallbackUrl = new URL(posterFallback, window.location.href).href
    if (image.src !== fallbackUrl) image.src = posterFallback
  }
  await loadMovies()
</script>

<style scoped>
.main-page { min-height:100vh; background:#09090b; color:#fff; padding:32px 5vw 70px; }
.hero { min-height:280px; border-radius:24px; padding:48px; display:flex; align-items:flex-end; justify-content:space-between; background:linear-gradient(120deg,rgba(10,10,12,.92),rgba(10,10,12,.15)), url('https://images.unsplash.com/photo-1489599849927-2ee91cede3ba') center/cover; box-shadow:0 24px 60px rgba(0,0,0,.35); }
.hero h1 { max-width:760px; margin:10px 0; font-size:clamp(38px,5vw,72px); line-height:.98; }
.hero h1 em { color:#ff4d5a; font-style:normal; }
.hero p { color:#d3d3d8; font-size:18px; }
.eyebrow { color:#ff4d5a; letter-spacing:.22em; font-weight:800; }
.hero-actions { display:flex; gap:12px; flex-shrink:0; }
.hero-actions a,.hero-actions button { border:0; border-radius:999px; padding:14px 20px; font-weight:800; text-decoration:none; }
.primary { background:#ff3b4a; color:white; }
.secondary { background:#fff; color:#111; }
.toolbar { display:flex; gap:12px; margin:28px 0 18px; }
.toolbar input,.toolbar select { border:1px solid #27272a; background:#151518; color:white; border-radius:12px; padding:13px 16px; }
.toolbar input { flex:1; }
.movie-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(190px,1fr)); gap:18px; }
.movie-card { overflow:hidden; border-radius:16px; background:#151518; transition:.25s; }
.movie-card:hover { transform:translateY(-6px); box-shadow:0 20px 40px rgba(0,0,0,.35); }
.movie-card a { color:white; text-decoration:none; }
.movie-card img { width:100%; aspect-ratio:2/3; object-fit:cover; display:block; }
.card-content { position:relative; padding:14px; }
.card-content h2 { font-size:17px; margin:8px 0 5px; }
.card-content p,.card-content span { color:#aaa; font-size:13px; }
.rating { position:absolute; right:12px; top:-32px; background:#ffb800; color:#111; border-radius:999px; padding:6px 9px; font-weight:900; }
.load-error,.load-status,.empty-state { margin:20px 0; padding:16px; border-radius:12px; background:#17171b; }
.load-error { color:#ff9ca4; border:1px solid #87343d; }
.load-status,.empty-state { color:#aaaab4; }
.empty-state h2 { margin:0 0 6px; color:#fff; }
.empty-state p { margin:0; }
.retry-button { margin-top:12px;padding:11px 16px;border:0;border-radius:10px;background:#ff4353;color:#fff;font-weight:800;cursor:pointer; }
.retry-button:disabled { opacity:.6;cursor:wait; }
@media(max-width:800px) { .hero{padding:28px;align-items:flex-start;flex-direction:column}.hero-actions{margin-top:20px}.toolbar{flex-direction:column}.movie-grid{grid-template-columns:repeat(2,minmax(0,1fr))} }
</style>
