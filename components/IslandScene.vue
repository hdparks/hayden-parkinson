<script setup>
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

const props = defineProps({ paused: Boolean })
const emit = defineEmits(['ready', 'unavailable'])
const host = ref(null)
const modelUrl = `${useRuntimeConfig().app.baseURL}models/island.glb`
let dispose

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
      varying vec2 vGround;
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
        vGround = p.xz;
        gerstner(p, dx, dz, vGround, normalize(vec2(.92,.38)), 4.1, .056, .42);
        gerstner(p, dx, dz, vGround, normalize(vec2(-.30,.94)), 2.6, .028, .39);
        gerstner(p, dx, dz, vGround, normalize(vec2(.81,-.59)), 1.36, .014, .34);
        gerstner(p, dx, dz, vGround, normalize(vec2(.23,.97)), .81, .009, .29);
        vNormal = normalize(cross(dz, dx));
        vWorld = p;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec3 vWorld;
      varying vec2 vGround;
      varying vec3 vNormal;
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

        vec3 n = normalize(vNormal);
        vec3 viewDir = normalize(cameraPosition - vWorld);
        float glint = pow(max(0., dot(n, normalize(viewDir + normalize(vec3(-.56,.69,.48))))), 55.);
        float light = dot(n, normalize(vec3(-.68,.38,.22))) - .36;
        color *= 1. + light * 2.7;
        color += vec3(.31,.66,.59) * glint * .37;
        float pattern = sin(p.x*12. + sin(p.y*7. - uTime*.55)*1.5) *
                        sin(p.y*13. - p.x*5. + sin(p.x*4.7 + uTime*.63));
        color += vec3(.12,.30,.22) * smoothstep(.55,.98,pattern) * (1.-smoothstep(0.,.31,depth)) * .34;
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
  }
  const observer = new ResizeObserver(resize)
  observer.observe(host.value)
  resize()

  let model, palm, crown, frame, stopped = false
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
    renderer.render(scene, camera)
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
    sun.shadow.dispose()
    waterGeometry.dispose()
    waterMaterial.dispose()
    renderer.dispose()
    renderer.domElement.remove()
  }

  try {
    const { scene: loaded } = await new GLTFLoader().loadAsync(modelUrl)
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
    emit('ready')
  } catch (error) {
    if (!stopped) {
      console.error('Island scene could not load', error)
      dispose()
      emit('unavailable')
    }
  }
})

onBeforeUnmount(() => dispose?.())
</script>

<template>
  <div ref="host" class="scene-canvas" aria-hidden="true" />
</template>

<style scoped>
.scene-canvas {
  position: absolute;
  inset: 0;
}
.scene-canvas :deep(canvas) {
  display: block;
  width: 100%;
  height: 100%;
}
</style>
