<script setup>
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import CycleTimePost from './CycleTimePost.vue'
import { createMessageBottle } from '../utils/messageBottle.js'
import { gerstnerCalls } from '../utils/oceanWaves.js'

const props = defineProps({ paused: Boolean })
const emit = defineEmits(['unavailable'])
const host = ref(null)
const modelBase = `${useRuntimeConfig().app.baseURL}models/`
const bottleButton = ref(null)
const bottlePosition = ref(null)
const reader = ref(null)
const pageOpened = ref(false)
let messageBottle
let dispose

function openMessage() {
  reader.value.showModal()
  messageBottle.open()
}

function closeMessage() {
  pageOpened.value = false
  messageBottle?.close()
  bottleButton.value?.focus()
}

onMounted(async () => {
  let renderer
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true })
  } catch {
    emit('unavailable')
    return
  }

  const scene = new THREE.Scene()
  scene.background = new THREE.Color(0x123f50)
  const camera = new THREE.PerspectiveCamera(34, 1, .1, 170)
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75))
  renderer.transmissionResolutionScale = .55
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.2
  host.value.appendChild(renderer.domElement)

  const sky = new THREE.HemisphereLight(0xe2fff7, 0x917649, 1.34)
  const sun = new THREE.DirectionalLight(0xffe6b5, 2.55)
  sun.position.set(-6, 10, 5)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, far: 31 })
  sun.shadow.normalBias = .035
  sun.shadow.bias = -.0004
  scene.add(sky, sun)

  const waterGeometry = new THREE.PlaneGeometry(152, 152, 420, 420)
  waterGeometry.rotateX(-Math.PI / 2)
  // Directional Gerstner displacement, NVIDIA GPU Gems chapter 1, equation 9.
  const waterMaterial = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: `
      uniform float uTime;
      varying vec3 vWorld;
      varying vec3 vNormal;
      void gerstner(inout vec3 p, inout vec3 dx, inout vec3 dz, vec2 origin,
                    vec2 dir, float length, float amplitude, float q) {
        float k = 6.2831853 / length;
        float phase = k * dot(dir, origin) - sqrt(9.81 * k) * uTime * .44;
        float s = sin(phase), c = cos(phase);
        p += amplitude * vec3(q * dir.x * c, s, q * dir.y * c);
        vec3 slope = amplitude * k * vec3(-q * dir.x * s, c, -q * dir.y * s);
        dx += slope * dir.x;
        dz += slope * dir.y;
      }
      void main() {
        vec3 p = position;
        vec3 dx = vec3(1., 0., 0.), dz = vec3(0., 0., 1.);
        vec2 ground = p.xz;
        ${gerstnerCalls}
        vNormal = normalize(cross(dz, dx));
        vWorld = p;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec3 vWorld;
      varying vec3 vNormal;
      float hashCell(vec2 p) {
        vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973));
        q += dot(q, q.yzx + 33.33);
        return fract((q.x + q.y) * q.z);
      }
      float waterNoise(vec2 p) {
        vec2 cell = floor(p);
        vec2 f = fract(p);
        vec2 weight = f * f * (3. - 2. * f);
        float bottom = mix(hashCell(cell), hashCell(cell + vec2(1., 0.)), weight.x);
        float top = mix(hashCell(cell + vec2(0., 1.)), hashCell(cell + 1.), weight.x);
        // Fade detail as its cells approach pixel size in the distance.
        float detail = 1. - smoothstep(.28, .95, length(fwidth(p)));
        return mix(.5, mix(bottom, top, weight.y), detail);
      }
      float ridge(float v, float width) {
        return 1. - smoothstep(0., width, abs(v));
      }
      void main() {
        vec2 p = vWorld.xz;
        vec2 ellipse = p / vec2(3.52, 2.64);
        float a = atan(-ellipse.y, ellipse.x);
        float shore = length(ellipse) - (1. + .075*sin(3.*a+.6) + .045*cos(5.*a-.4));
        float depth = max(0., shore);
        vec3 color = mix(vec3(.062,.49,.36), vec3(.009,.28,.295), smoothstep(0., .78, depth));
        color = mix(color, vec3(.006,.085,.121), smoothstep(.53, 4.6, depth));

        vec2 drift = vec2(.045, -.028) * uTime;
        float broad = waterNoise(p * .34 + drift);
        float fine = waterNoise(vec2(p.x + p.y * .67, p.y - p.x * .41) * 1.64 - drift);
        float tint = (broad - .5) * .14 + (fine - .5) * .07;
        color *= 1. + tint;

        // Regular wave slopes read as a grid when they dominate the water color.
        float nearWater = 1. - smoothstep(.15, 2.7, depth);
        vec3 n = normalize(mix(vec3(0., 1., 0.), vNormal, mix(.19, .72, nearWater)));
        vec3 viewDir = normalize(cameraPosition - vWorld);
        float glint = pow(max(0., dot(n, normalize(viewDir + normalize(vec3(-.56,.69,.48))))), 55.);
        float light = dot(n, normalize(vec3(-.68,.38,.22))) - .36;
        color *= 1. + light * mix(.76, 1.9, nearWater);
        color += vec3(.31,.66,.59) * glint * mix(.13, .34, nearWater) * mix(.58, 1., fine);
        vec2 shimmerUV = p * 9. + vec2(broad, fine) * 2.6 + drift * 4.;
        float shimmer = waterNoise(shimmerUV);
        color += vec3(.12,.30,.22) * smoothstep(.58,.9,shimmer) * (1.-smoothstep(0.,.31,depth)) * .24;
        float wobble = .014*sin(18.*a + uTime*1.3) + .009*sin(37.*a - uTime*.9);
        float wash = ridge(shore - .021 - vWorld.y*.24 + wobble, .032);
        float incoming = 0.;
        for (int i = 0; i < 2; i++) {
          float phase = fract(uTime*.23 + float(i)*.5 + .13*sin(a-1.));
          float line = .34 - .30*phase;
          float broken = smoothstep(-.77,.65,sin(a*9.+float(i)*2.) + .36*sin(a*29.));
          incoming += ridge(shore-line+wobble, .029) * sin(phase*3.14159) * broken;
        }
        float foam = clamp(wash*.86 + incoming*.42, 0., 1.);
        color = mix(color, vec3(.76,.96,.84), foam);
        gl_FragColor = vec4(color, 1.);
        #include <colorspace_fragment>
      }
    `,
  })
  const water = new THREE.Mesh(waterGeometry, waterMaterial)
  scene.add(water)

  const resize = () => {
    const { clientWidth: width, clientHeight: height } = host.value
    const mobile = width < 760
    camera.position.set(7.7, 11, 15)
    camera.lookAt(0, 1.53, 0)
    camera.fov = mobile ? 49 : 35
    camera.aspect = width / height
    camera.setViewOffset(width, height, mobile ? 0 : -width * .155, mobile ? height * .085 : -height * .025, width, height)
    camera.updateProjectionMatrix()
    renderer.setSize(width, height)
    messageBottle?.resize(width, height)
  }
  const observer = new ResizeObserver(resize)
  observer.observe(host.value)
  resize()

  let model, bottleAssets, palm, crown, frame, stopped = false
  let motionTime = 1.65
  let previous = performance.now()
  const render = (now) => {
    if (!props.paused) motionTime += Math.min((now - previous) / 1000, .05)
    previous = now
    waterMaterial.uniforms.uTime.value = motionTime
    if (palm && crown) {
      palm.rotation.z = Math.sin(motionTime * 1.22) * .038
      palm.rotation.x = Math.sin(motionTime * 1.07 + .7) * .021
      crown.rotation.z = Math.sin(motionTime * 1.51 - .4) * .052
      crown.children.forEach((frond, index) => {
        if (frond.name.startsWith('Frond')) frond.rotation.x = Math.sin(motionTime * 1.75 + index * .54) * .042
      })
    }
    messageBottle?.float(motionTime)
    renderer.render(scene, camera)
    messageBottle?.draw(now, props.paused)
    frame = requestAnimationFrame(render)
  }

  const releaseModel = (root) => root?.traverse((part) => {
    part.geometry?.dispose()
    part.material?.dispose()
  })
  dispose = () => {
    stopped = true
    cancelAnimationFrame(frame)
    observer.disconnect()
    releaseModel(model)
    messageBottle?.dispose()
    bottleAssets?.forEach(releaseModel)
    sun.shadow.dispose()
    waterGeometry.dispose()
    waterMaterial.dispose()
    renderer.dispose()
    renderer.domElement.remove()
  }

  const loader = new GLTFLoader()
  try {
    const { scene: loaded } = await loader.loadAsync(modelBase + 'island.glb')
    if (stopped) {
      releaseModel(loaded)
      return
    }
    model = loaded
    palm = model.getObjectByName('Palm')
    crown = model.getObjectByName('Crown')
    model.traverse((part) => {
      if (!part.isMesh) return
      part.castShadow = true
      part.receiveShadow = true
      part.material.side = THREE.DoubleSide
    })
    scene.add(model)
    render(performance.now())
  } catch (error) {
    if (!stopped) {
      console.error('Island scene could not load', error)
      dispose()
      emit('unavailable')
    }
    return
  }

  try {
    const { scene: assets } = await loader.loadAsync(modelBase + 'bottle.glb')
    if (stopped) {
      releaseModel(assets)
      return
    }
    // Keep ownership of the exported nodes after attaching them to the scene.
    bottleAssets = assets.children.slice()
    messageBottle = createMessageBottle({
      assets, scene, camera, renderer,
      getReader: () => reader.value,
      getPageBounds: () => {
        const page = reader.value.getBoundingClientRect()
        const canvas = host.value.getBoundingClientRect()
        return {
          width: page.width,
          x: page.left + page.width / 2 - canvas.left,
          y: page.top + page.height / 2 - canvas.top,
        }
      },
      onPosition: ({ x, y }) => {
        if (bottleButton.value) bottleButton.value.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`
        else if (!bottlePosition.value) bottlePosition.value = { x, y }
      },
      onOpened: () => { pageOpened.value = true },
    })
    resize()
  } catch (error) {
    if (!stopped) console.error('Message bottle could not load', error)
  }
})

onBeforeUnmount(() => dispose?.())
</script>

<template>
  <div ref="host" class="scene-canvas" aria-hidden="true" />
  <button v-if="bottlePosition" ref="bottleButton" type="button" class="bottle-button"
    :style="{ transform: `translate(${bottlePosition.x}px, ${bottlePosition.y}px) translate(-50%, -50%)` }"
    aria-label="Open message" aria-haspopup="dialog" @click="openMessage" />

  <dialog ref="reader" class="message-reader" aria-label="Message in a bottle" @close="closeMessage">
    <button class="reader-close" type="button" aria-label="Close message" autofocus @click="reader.close()">×</button>
    <article class="message-article" :class="{ 'message-pending': !pageOpened }" tabindex="0">
      <p class="message-label">Message in a bottle</p>
      <CycleTimePost />
    </article>
  </dialog>
</template>

<style scoped>
.scene-canvas {
  position: absolute;
  inset: 0;
}
.scene-canvas:has(~ .message-reader[open]) { z-index: 2; }
.scene-canvas :deep(canvas) {
  display: block;
  width: 100%;
  height: 100%;
}
.bottle-button {
  position: absolute;
  z-index: 1;
  width: clamp(58px, 10svh, 96px);
  height: 44px;
  top: 0;
  left: 0;
  border-radius: 45%;
  cursor: pointer;
}
.message-reader {
  --page-width: min(88vw, 540px, 66svh);
  position: fixed;
  inset: 0;
  width: var(--page-width);
  /* WebKit can collapse a dialog with only absolutely positioned children. */
  height: calc(var(--page-width) * 1.25);
  max-width: none;
  max-height: none;
  margin: auto;
  padding: 0;
  overflow: visible;
  border: 0;
  background: transparent;
  color: #362410;
  container-type: inline-size;
}
.message-reader::backdrop { background: transparent; }
.reader-close {
  position: absolute;
  z-index: 1;
  top: .5rem;
  right: .5rem;
  width: 44px;
  height: 44px;
  display: grid;
  place-items: center;
  border: 1px solid #ffebc17a;
  border-radius: 50%;
  background: #173439;
  color: #fff2d5;
  font: 26px/1 Georgia, serif;
}
.message-article {
  position: absolute;
  inset: 10% 9%;
  padding: 6% 3%;
  overflow: auto;
  overscroll-behavior: contain;
  font: max(13px, calc(4.6cqw - 2pt))/1.55 Georgia, serif;
}
.message-pending { visibility: hidden; }
.message-label {
  margin: 0 0 3.5cqw;
  font: 600 2.2cqw/1.4 Arial, sans-serif;
  letter-spacing: .16em;
  text-transform: uppercase;
}
.message-article :deep(h2) {
  margin: 0 0 3.3cqw;
  font: 400 10cqw/1 Baskerville, Georgia, serif;
}
.message-article :deep(h3) {
  margin: .95em 0 .45em;
  font: 600 1.2em/1.2 Baskerville, Georgia, serif;
}
.message-article :deep(p:not(.message-label)) { margin: 0 0 .8em; }
.message-article :deep(a) { color: inherit; text-decoration: underline; }
.bottle-button:focus-visible, .reader-close:focus-visible {
  outline: 2px solid #fff0b6;
  outline-offset: 3px;
}
</style>
