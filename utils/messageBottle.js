import * as THREE from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { sampleWater } from './oceanWaves.js'

const PAGE_HEIGHT = 1.25
const FLIGHT_END = 3650
const UNFURL_START = FLIGHT_END / 2

function printPost(geometry, post) {
  // Map ink to the original flat sheet so the lettering follows each curl.
  const position = geometry.attributes.position
  const uv = new Float32Array(position.count * 2)
  for (let i = 0; i < position.count; i++) {
    uv[i * 2] = position.getX(i) + .5
    uv[i * 2 + 1] = position.getY(i) / PAGE_HEIGHT + .5
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2))

  const canvas = document.createElement('canvas')
  const width = canvas.width = 1024
  canvas.height = width * PAGE_HEIGHT
  const ink = canvas.getContext('2d')
  ink.fillStyle = '#362410'
  ink.textBaseline = 'top'
  const left = width * .1146
  const maxWidth = width - 2 * left
  let y = canvas.height * .10 + width * .0492
  // Long posts keep their margins during the animation and scroll in the reader.
  ink.beginPath()
  ink.rect(left, y, maxWidth, canvas.height * .90 - y)
  ink.save()
  ink.clip()

  function write(text, font, lineHeight) {
    let line = ''
    ink.font = font
    for (const part of text.matchAll(/[^\s\u2010-]+[\u2010-]?|[\u2010-]|\s+/g)) {
      const next = (line + part[0]).trimStart()
      if (line && ink.measureText(next.trimEnd()).width > maxWidth) {
        ink.fillText(line.trimEnd(), left, y)
        y += lineHeight
        line = part[0].trimStart()
      } else {
        line = next
      }
    }
    ink.fillText(line, left, y)
    y += lineHeight
  }

  ink.letterSpacing = `${width * .022 * .16}px`
  write(post.label.toUpperCase(), `600 ${width * .022}px Arial`, width * .022 * 1.4)
  ink.letterSpacing = '0px'
  y += width * .035
  write(post.title, `${width * .10}px Baskerville, Georgia, serif`, width * .10)
  y += width * .033
  write(post.body, `${width * .046}px Georgia, serif`, width * .046 * 1.55)
  ink.restore()

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return {
    texture,
    alignToReader(reader) {
      const page = reader.getBoundingClientRect()
      const article = reader.querySelector('article')
      const bounds = article.getBoundingClientRect()
      const scale = width / page.width
      ink.clearRect(0, 0, width, canvas.height)
      ink.save()
      ink.scale(scale, scale)
      ink.beginPath()
      ink.rect(bounds.left - page.left, bounds.top - page.top, bounds.width, bounds.height)
      ink.clip()
      ink.textBaseline = 'alphabetic'
      const range = document.createRange()

      for (const block of article.children) {
        if (block.getBoundingClientRect().top >= bounds.bottom) break
        const marker = document.createElement('span')
        marker.style.cssText = 'display:inline-block;width:0;height:0'
        block.prepend(marker)
        const baseline = marker.getBoundingClientRect().bottom
        marker.remove()

        // DOM ranges preserve the browser's wrap and the styles of inline markup.
        const nodes = document.createTreeWalker(block, NodeFilter.SHOW_TEXT)
        const blockStyle = getComputedStyle(block)
        const lineHeight = parseFloat(blockStyle.lineHeight)
        let firstTop
        for (let text = nodes.nextNode(); text; text = nodes.nextNode()) {
          const style = getComputedStyle(text.parentElement)
          ink.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
          ink.letterSpacing = style.letterSpacing === 'normal' ? '0px' : style.letterSpacing
          for (const word of text.data.matchAll(/[^\s\u2010-]+[\u2010-]?|[\u2010-]/g)) {
            range.setStart(text, word.index)
            range.setEnd(text, word.index + word[0].length)
            const { left, top, width: wordWidth } = range.getBoundingClientRect()
            firstTop ??= top
            const y = baseline + Math.round((top - firstTop) / lineHeight) * lineHeight - page.top
            const content = style.textTransform === 'uppercase' ? word[0].toUpperCase() : word[0]
            ink.fillText(content, left - page.left, y)
            if (style.textDecorationLine.includes('underline')) {
              ink.fillRect(left - page.left, y + 2, wordWidth, 1)
            }
          }
        }
      }
      ink.restore()
      texture.needsUpdate = true
    },
  }
}

function curlSheet(geometry) {
  const position = geometry.attributes.position
  const rest = position.array.slice()
  return (unrolled) => {
    const fold = PAGE_HEIGHT * (unrolled - .5)
    for (let i = 0; i < position.count; i++) {
      const x = rest[i * 3]
      const y = rest[i * 3 + 1]
      const z = rest[i * 3 + 2]
      const rolled = y < -fold
      const angle = (y + fold) * 21
      const radius = .052 + .026 * (y + PAGE_HEIGHT / 2) / PAGE_HEIGHT
      position.setXYZ(i, x, rolled ? -fold + radius * Math.sin(angle) : y,
        rolled ? z + radius * (1 - Math.cos(angle)) : z)
    }
    position.needsUpdate = true
    geometry.computeVertexNormals()
  }
}

export function createMessageBottle({ assets, scene, camera, renderer, getReader, getPageBounds, onPosition, onOpened }) {
  const glass = assets.getObjectByName('BottleGlass')
  const sheet = assets.getObjectByName('Parchment')

  const environmentSource = new RoomEnvironment()
  const generator = new THREE.PMREMGenerator(renderer)
  const environment = generator.fromScene(environmentSource, .12)
  environmentSource.dispose()
  generator.dispose()
  glass.material.envMap = environment.texture
  Object.assign(glass.material, {
    envMapIntensity: .85,
    transmission: 1,
    thickness: .12,
    attenuationColor: new THREE.Color(0x43c47d),
    attenuationDistance: .30,
  })

  const pivot = .54
  const floatX = 2.04
  const floatZ = 3.25
  const bottle = new THREE.Group()
  glass.position.y = -pivot
  bottle.add(glass)
  scene.add(bottle)

  const paperMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: Boolean(sheet.geometry.attributes.color),
    roughness: .94,
    side: THREE.DoubleSide,
    toneMapped: false,
  })
  const article = getReader().querySelector('article')
  const { texture: inkTexture, alignToReader } = printPost(sheet.geometry, {
    label: article.querySelector('.message-label').textContent,
    title: article.querySelector('h2').textContent,
    body: article.querySelector('h2 + p').textContent,
  })
  const printedPaper = paperMaterial.clone()
  printedPaper.map = inkTexture
  printedPaper.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <map_fragment>', '')
      .replace('#include <colorspace_fragment>', `
        #include <colorspace_fragment>
        float inkCoverage = texture2D(map, vMapUv).a;
        gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(54., 36., 16.) / 255., inkCoverage);
      `)
  }
  const rolledGeometry = sheet.geometry.clone()
  curlSheet(rolledGeometry)(0)
  const rolled = new THREE.Mesh(rolledGeometry, printedPaper)
  rolled.rotation.z = -Math.PI / 2
  rolled.scale.setScalar(.62)
  rolled.position.set(-.386, .967 - pivot, -.032)
  bottle.add(rolled)

  const overlay = new THREE.Scene()
  const overlayCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 1200)
  overlayCamera.position.z = 800
  overlay.add(new THREE.AmbientLight(0xffffff, 1.45))
  const key = new THREE.DirectionalLight(0xffedcf, 1.5)
  key.position.set(-.3, .7, 1)
  overlay.add(key)
  const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({
    color: 0x061d24,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  }))
  backdrop.position.z = -150
  backdrop.renderOrder = -1
  overlay.add(backdrop)

  const page = new THREE.Mesh(sheet.geometry, printedPaper)
  const setCurl = curlSheet(page.geometry)
  page.frustumCulled = false
  overlay.add(page)

  let width, height, originX, originY, flightAngle, pageBounds, openAt = null, opened = false
  let lastCurl = -1
  const anchor = new THREE.Vector3()
  const surface = new THREE.Vector3()
  const neckSurface = new THREE.Vector3()
  const baseSurface = new THREE.Vector3()
  const rollOffset = new THREE.Vector3()

  function float(time) {
    sampleWater(floatX, floatZ, time, surface)
    sampleWater(floatX + .49, floatZ + .13, time, neckSurface)
    sampleWater(floatX - .49, floatZ - .13, time, baseSurface)
    bottle.position.copy(surface)
    bottle.position.y += .106
    bottle.rotation.set(
      .14 + .12 * Math.sin(time * 1.9),
      -.24 + .06 * Math.sin(time * 1.1),
      -1.20 + Math.atan2(neckSurface.y - baseSurface.y, 1.02),
      'YXZ',
    )
    bottle.updateMatrixWorld(true)
    anchor.copy(bottle.position).project(camera)
    onPosition({ x: (1 + anchor.x) * width / 2, y: (1 - anchor.y) * height / 2 })
  }

  function resize(w, h) {
    width = w
    height = h
    if (openAt !== null) {
      pageBounds = getPageBounds()
      if (!opened) alignToReader(getReader())
    }
    camera.updateMatrixWorld()
    overlayCamera.left = -width / 2
    overlayCamera.right = width / 2
    overlayCamera.top = height / 2
    overlayCamera.bottom = -height / 2
    overlayCamera.updateProjectionMatrix()
    backdrop.scale.set(width, height, 1)
  }

  const ease = (t) => t * t * (3 - 2 * t)
  function draw(now, reducedMotion) {
    if (openAt === null) return
    const elapsed = reducedMotion ? FLIGHT_END : now - openAt
    const unroll = ease(THREE.MathUtils.clamp((elapsed - UNFURL_START) / (FLIGHT_END - UNFURL_START), 0, 1))

    const progress = THREE.MathUtils.clamp(elapsed / FLIGHT_END, 0, 1)
    const loopProgress = Math.min(progress / .88, 1)
    // Approach at a steady rate, braking only as the roll reaches reading distance.
    const travel = progress < .8 ? progress / .9 : 1 - (1 - progress) ** 2 / .36

    // One angular cycle per loop. The phase stretches near each crest and
    // compresses near the bottom, so the gust lifts and then drops the roll.
    const phase = 4 * Math.PI * loopProgress
    const angle = phase + .66 * Math.sin(phase)
    const gust = ease(Math.min((1 - loopProgress) * 10, 1))
    const sweep = Math.min(width * .22, height * .12, 135)
    const lift = .5 * (1 - Math.cos(angle))
    const scale = THREE.MathUtils.lerp(36, pageBounds.width, travel)
    page.scale.setScalar(scale)
    page.rotation.set(
      (1 - travel) * .32 + gust * .64 * Math.sin(angle),
      gust * .52 * Math.sin(phase * 1.5),
      (1 - travel) * flightAngle + gust * (.74 * Math.sin(angle) + .21 * Math.sin(phase * 2)),
    )
    page.position.set(
      THREE.MathUtils.lerp(originX, pageBounds.x - width / 2, travel) + gust * sweep * Math.sin(angle),
      THREE.MathUtils.lerp(originY, height / 2 - pageBounds.y, travel) + 1.55 * sweep * gust * lift,
      0,
    )
    // Follow the roll itself while it flies, then center the full sheet as it opens.
    rollOffset.set(0, PAGE_HEIGHT / 2 * (1 - unroll) * scale, 0).applyEuler(page.rotation)
    page.position.sub(rollOffset)
    backdrop.material.opacity = .70 * travel
    if (lastCurl !== unroll) {
      setCurl(unroll)
      lastCurl = unroll
    }

    if (!opened && elapsed >= FLIGHT_END) {
      opened = true
      // Hand off to selectable, scrollable text in the same place on the sheet.
      page.material = paperMaterial
      onOpened()
    }
    const previousClear = renderer.autoClear
    renderer.autoClear = false
    renderer.clearDepth()
    renderer.render(overlay, overlayCamera)
    renderer.autoClear = previousClear
  }

  return {
    resize,
    draw,
    float,
    open() {
      pageBounds = getPageBounds()
      getReader().querySelector('article').scrollTop = 0
      alignToReader(getReader())
      page.material = printedPaper
      anchor.set(0, 1.20 - pivot, 0).applyMatrix4(bottle.matrixWorld).project(camera)
      originX = anchor.x * width / 2
      originY = anchor.y * height / 2
      anchor.copy(bottle.position).project(camera)
      flightAngle = Math.atan2(originY - anchor.y * height / 2, originX - anchor.x * width / 2)
      rolled.visible = false
      openAt = performance.now()
    },
    close() {
      openAt = null
      opened = false
      rolled.visible = true
    },
    dispose() {
      environment.dispose()
      rolledGeometry.dispose()
      inkTexture.dispose()
      printedPaper.dispose()
      paperMaterial.dispose()
      backdrop.geometry.dispose()
      backdrop.material.dispose()
    },
  }
}
