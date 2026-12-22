// Shared by the GPU water and the bottle's CPU buoyancy sample.
const waves = [
  [.92, .38, 4.1, .056, .42],
  [-.30, .94, 2.6, .028, .39],
  [.81, -.59, 1.36, .014, .34],
  [.23, .97, .81, .009, .29],
].map(([x, z, length, amplitude, steepness]) => {
  const magnitude = Math.hypot(x, z)
  return { x: x / magnitude, z: z / magnitude, length, amplitude, steepness }
})

export const gerstnerCalls = waves.map(({ x, z, length, amplitude, steepness }) =>
  `gerstner(p, dx, dz, ground, vec2(${x}, ${z}), ${length}, ${amplitude}, ${steepness});`,
).join('\n')

export function sampleWater(x, z, time, target) {
  target.set(x, 0, z)
  for (const wave of waves) {
    const k = 2 * Math.PI / wave.length
    const phase = k * (wave.x * x + wave.z * z) - Math.sqrt(9.81 * k) * time * .44
    const push = wave.steepness * wave.amplitude * Math.cos(phase)
    target.x += push * wave.x
    target.y += wave.amplitude * Math.sin(phase)
    target.z += push * wave.z
  }
  return target
}
