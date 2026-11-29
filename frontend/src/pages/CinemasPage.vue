<template>
  <main class="cinemas-page">
    <header>
      <div><span>KINOAHEL</span><h1>Leia lähim kino</h1></div>
      <button class="refresh-button" :disabled="loading" @click="load">
        {{ loading ? 'Laadin...' : 'Värskenda' }}
      </button>
    </header>
    <div class="toolbar">
      <input v-model="search" aria-label="Otsi kino nime järgi" placeholder="Kino nimi...">
      <select v-model="city" aria-label="Filtreeri linna järgi"><option value="">Kõik linnad</option><option v-for="item in cities" :key="item">{{ item }}</option></select>
    </div>
    <p v-if="error" class="load-error" role="alert">{{ error }}</p>
    <p v-if="loading" class="load-status" role="status">Laadin kinode nimekirja...</p>
    <div class="cinema-grid">
      <article v-for="cinema in cinemas" :key="cinema.id">
        <img :alt="cinema.name" :src="cinema.image || cinemaFallback" @error="useCinemaFallback">
        <div>
          <span>{{ cinema.city }}</span>
          <h2>{{ cinema.name }}</h2>
          <p>{{ cinema.address }}</p>
          <p v-if="cinema.phone || cinema.email">{{ [cinema.phone, cinema.email].filter(Boolean).join(' · ') }}</p>
          <p class="hall-count">{{ cinema.rooms.length }} saali · {{ cinema.rooms.reduce((total, room) => total + room.capacity, 0) }} kohta</p>
          <b>Formaadid: {{ cinema.formats }}</b>
        </div>
      </article>
    </div>
    <section v-if="!loading && !error && cinemas.length === 0" class="empty-state" role="status">
      <h2>Kinosid ei leitud</h2>
      <p>Muuda otsingut või vali teine linn.</p>
    </section>
  </main>
</template>
<script setup>
  import { computed, onBeforeUnmount, ref } from 'vue'
  import cinemaFallback from '@/assets/banner1.jpg'
  import { API_URL } from '@/config'
  const allCinemas = ref([])
  const cities = ref(['Tallinn', 'Tartu'])
  const search = ref('')
  const city = ref('')
  const loading = ref(false)
  const error = ref('')
  let requestId = 0
  let activeRequest
  const cinemas = computed(() => {
    const query = search.value.toLocaleLowerCase('et-EE')
    return allCinemas.value.filter(cinema =>
      (!query || String(cinema.name || '').toLocaleLowerCase('et-EE').includes(query))
      && (!city.value || cinema.city === city.value),
    )
  })

  onBeforeUnmount(() => activeRequest?.abort())

  async function load () {
    const currentRequestId = ++requestId
    activeRequest?.abort()
    activeRequest = new AbortController()
    loading.value = true
    error.value = ''
    try {
      const response = await fetch(`${API_URL}/cinemas`, { signal: activeRequest.signal })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Kinosid ei saanud laadida.')
      if (!Array.isArray(data)) throw new Error('Kinode serverivastus ei olnud korrektne.')
      if (currentRequestId !== requestId) return
      allCinemas.value = data
      cities.value = [...new Set(data.map(cinema => cinema.city).filter(Boolean))]
    } catch (requestError) {
      if (requestError.name === 'AbortError' || currentRequestId !== requestId) return
      error.value = requestError instanceof Error ? requestError.message : 'Kinosid ei saanud laadida.'
    } finally {
      if (currentRequestId === requestId) {
        loading.value = false
        activeRequest = undefined
      }
    }
  }
  function useCinemaFallback (event) {
    const image = event.currentTarget
    if (image.src !== new URL(cinemaFallback, window.location.href).href) image.src = cinemaFallback
  }
  await load()
</script>
<style scoped>
.cinemas-page{min-height:100vh;background:#09090b;color:white;padding:45px 5vw}.cinemas-page header{display:flex;align-items:center;justify-content:space-between;gap:16px}.cinemas-page header span{color:#ff3b4a;font-weight:800}.cinemas-page h1{font-size:52px;margin:8px 0 24px}.refresh-button{padding:12px 16px;border:1px solid #3a3a40;border-radius:10px;background:#202024;color:#fff;cursor:pointer}.refresh-button:disabled{opacity:.6;cursor:wait}.toolbar{display:flex;gap:12px;margin-bottom:20px}.toolbar input,.toolbar select{padding:13px;border-radius:10px;border:1px solid #333;background:#151518;color:white}.toolbar input{flex:1}.cinema-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px}.cinema-grid article{display:grid;grid-template-columns:220px 1fr;background:#151518;border-radius:16px;overflow:hidden}.cinema-grid img{width:220px;height:220px;object-fit:cover}.cinema-grid article div{padding:20px}.cinema-grid span{color:#ff3b4a}.cinema-grid p{color:#aaa}.load-error,.load-status,.empty-state{margin:20px 0;padding:16px;border-radius:12px;background:#17171b}.load-error{color:#ff9ca4;border:1px solid #87343d}.load-status,.empty-state{color:#aaaab4}.empty-state h2{margin:0 0 6px;color:#fff}.empty-state p{margin:0}@media(max-width:800px){.cinema-grid{grid-template-columns:1fr}.cinema-grid article{grid-template-columns:120px 1fr}.cinema-grid img{width:120px;height:100%}}@media(max-width:480px){.cinemas-page{padding:28px 16px}.cinemas-page h1{font-size:38px}}
</style>
