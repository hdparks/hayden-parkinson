<script setup>
useSeoMeta({
  title: 'Hayden Parkinson',
  description: 'Hayden Parkinson, software developer in Boise, Idaho.',
})

const homeUrl = useRuntimeConfig().app.baseURL
const paused = ref(false)
const sceneReady = ref(false)
const unavailable = ref(false)
const hasMotionPreference = ref(false)
let motionPreference

const syncMotionPreference = () => {
  paused.value = motionPreference.matches
  hasMotionPreference.value = true
}
onMounted(() => {
  motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)')
  syncMotionPreference()
  motionPreference.addEventListener('change', syncMotionPreference)
})
onBeforeUnmount(() => motionPreference?.removeEventListener('change', syncMotionPreference))
</script>

<template>
  <main class="home">
    <ClientOnly>
      <IslandScene :paused="paused || !hasMotionPreference"
        @ready="sceneReady = true" @unavailable="unavailable = true" />
    </ClientOnly>
    <div class="shade" aria-hidden="true" />

    <header class="masthead">
      <a class="monogram" :href="homeUrl" aria-label="Hayden Parkinson home">HP<span>.</span></a>
      <a class="external" href="https://github.com/hdparks">
        GitHub <span aria-hidden="true">↗</span>
      </a>
    </header>

    <section class="intro" aria-labelledby="name">
      <p class="location"><span aria-hidden="true" /> BOISE, IDAHO</p>
      <h1 id="name">Hayden<br><em>Parkinson.</em></h1>
      <p class="role">Software developer</p>
    </section>

    <footer class="scene-controls">
      <p v-if="unavailable" role="status">3D scene unavailable</p>
      <button v-if="sceneReady" type="button" @click="paused = !paused">
        <span class="player-icon" aria-hidden="true">{{ paused ? '▶' : 'Ⅱ' }}</span>
        {{ paused ? 'Play scene' : 'Pause scene' }}
      </button>
    </footer>
  </main>
</template>

<style>
:root { color-scheme: dark; background: #082b35; }
body { margin: 0; }
.home {
  position: relative;
  isolation: isolate;
  min-height: 590px;
  height: 100svh;
  overflow: hidden;
  color: #f6f1de;
  font-family: "Helvetica Neue", Arial, sans-serif;
  background: radial-gradient(ellipse at 68% 54%, #297477, #082b35 66%);
}
.shade {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: linear-gradient(90deg, rgba(5,30,39,.92), rgba(5,32,39,.65) 23%, transparent 63%),
    linear-gradient(0deg, rgba(5,30,39,.46), transparent 19%, transparent 85%, rgba(5,30,39,.28));
}
.masthead {
  position: absolute;
  top: clamp(24px, 5.2vh, 54px);
  left: 5.6%;
  right: 5.6%;
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.monogram {
  font-weight: 800;
  font-size: 25px;
  letter-spacing: -.10em;
}
.monogram span { color: #e8c98a; }
.external, .scene-controls {
  font-size: 12px;
  letter-spacing: .13em;
  text-transform: uppercase;
}
.external { display: flex; gap: 12px; align-items: center; }
.external span { color: #ead195; font-size: 16px; }
.intro {
  position: absolute;
  top: 48%;
  left: 8.3%;
  transform: translateY(-43%);
}
.location {
  display: flex;
  gap: 11px;
  align-items: center;
  color: #e7cc96;
  font-size: 11px;
  letter-spacing: .25em;
  font-weight: 600;
  margin: 0 0 25px;
}
.location span { width: 24px; height: 1px; background: currentColor; }
.intro h1 {
  font-family: "Baskerville", "Times New Roman", serif;
  font-weight: 400;
  font-size: clamp(66px, 8.5vw, 148px);
  line-height: .82;
  letter-spacing: -.062em;
  margin: 0;
}
.intro em { font-weight: 400; }
.role { margin: 32px 0 0; color: #c6d4cc; font-size: 16px; letter-spacing: .025em; }
.scene-controls {
  position: absolute;
  bottom: clamp(22px, 5vh, 48px);
  right: 5.6%;
  color: #e1ece3;
}
.scene-controls button { display: flex; align-items: center; gap: 11px; min-height: 44px; text-transform: inherit; }
.player-icon {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  border: 1px solid #e1ece366;
  border-radius: 50%;
  font-size: 12px;
  letter-spacing: 0;
}
a:focus-visible, button:focus-visible { outline: 2px solid #f1d193; outline-offset: 6px; }
@media (max-width: 759px) {
  .home { min-height: 590px; }
  .shade {
    background: linear-gradient(0deg, rgba(5,30,39,.94), rgba(5,30,39,.54) 26%, transparent 60%, rgba(5,30,39,.32));
  }
  .intro { top: auto; bottom: 92px; transform: none; left: 7%; }
  .intro h1 { font-size: clamp(59px, 12vw, 94px); }
  .location { margin-bottom: 17px; }
  .role { margin-top: 19px; }
}
</style>
