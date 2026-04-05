import * as THREE from 'three'
import { MeshSurfaceSampler } from 'three/addons/math/MeshSurfaceSampler.js'
import { viewport } from './core/viewport.js'
import { params } from './config/persistence.js'
import { createCamera } from './core/camera.js'
import { createRenderer } from './core/renderer.js'
import { initInput, updateInput, mouseWorld, smoothedMouseVelocity, suckAmount } from './core/input.js'
import { loadFont, createShapeGeometry, parsePLY } from './simulation/geometry.js'
import { initCompute } from './simulation/compute.js'
import { initParticles } from './rendering/particles.js'
import { initTrail } from './rendering/trail.js'
import { initControls } from './ui/controls.js'

// --- Scene setup ---
const canvas = document.querySelector('canvas.viewport')
const scene = new THREE.Scene()

// --- Camera & controls ---
const { camera, controls } = createCamera(canvas, scene)

// --- Input handling ---
initInput(canvas, camera, controls)

// --- Renderer ---
const { renderer, composer, bloomPass } = createRenderer(canvas, scene, camera)

// --- Trail persistence ---
const { feedbackMaterial, outputMaterial, renderTargetA, renderTargetB, renderTrail } = initTrail()

// --- Geometry generation ---
await loadFont()

const particleCount = params.particleCount
const sampledPositions = new Float32Array(particleCount * 3)
const tempPosition = new THREE.Vector3()
let plyColorData = null

if (params.shape === 'ply' && params.plyFile) {
    const plyData = await parsePLY(params.plyFile)

    const validIndices = []
    for (let i = 0; i < plyData.vertexCount; i++) {
        if (plyData.opacities[i] > 0.1) validIndices.push(i)
    }

    let minX = Infinity, minY = Infinity, minZ = Infinity
    let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity
    for (const idx of validIndices) {
        const x = plyData.positions[idx * 3 + 0]
        const y = plyData.positions[idx * 3 + 1]
        const z = plyData.positions[idx * 3 + 2]
        minX = Math.min(minX, x); maxX = Math.max(maxX, x)
        minY = Math.min(minY, y); maxY = Math.max(maxY, y)
        minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z)
    }
    const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2, cz = (minZ + maxZ) / 2
    const extent = Math.max(maxX - minX, maxY - minY, maxZ - minZ)
    const scale = (8.0 * params.shapeScale) / extent
    const depthScale = 2.0

    const splatCount = validIndices.length
    const splatPositions = new Float32Array(splatCount * 3)
    const splatColors = new Float32Array(splatCount * 4)
    for (let i = 0; i < splatCount; i++) {
        const idx = validIndices[i]
        splatPositions[i * 3 + 0] = (plyData.positions[idx * 3 + 0] - cx) * scale
        splatPositions[i * 3 + 1] = -(plyData.positions[idx * 3 + 1] - cy) * scale
        splatPositions[i * 3 + 2] = (plyData.positions[idx * 3 + 2] - cz) * scale * depthScale
        splatColors[i * 4 + 0] = plyData.colors[idx * 3 + 0]
        splatColors[i * 4 + 1] = plyData.colors[idx * 3 + 1]
        splatColors[i * 4 + 2] = plyData.colors[idx * 3 + 2]
        splatColors[i * 4 + 3] = plyData.opacities[idx]
    }

    let scx = 0, scy = 0, scz = 0
    for (let i = 0; i < splatCount; i++) {
        scx += splatPositions[i * 3 + 0]
        scy += splatPositions[i * 3 + 1]
        scz += splatPositions[i * 3 + 2]
    }
    scx /= splatCount; scy /= splatCount; scz /= splatCount
    for (let i = 0; i < splatCount; i++) {
        splatPositions[i * 3 + 0] -= scx
        splatPositions[i * 3 + 1] -= scy
        splatPositions[i * 3 + 2] -= scz
    }

    const splatGeometry = new THREE.BufferGeometry()
    splatGeometry.setAttribute('position', new THREE.BufferAttribute(splatPositions, 3))
    splatGeometry.setAttribute('aColor', new THREE.BufferAttribute(splatColors, 4))
    const splatMaterial = new THREE.ShaderMaterial({
        vertexShader: /*glsl*/`
            attribute vec4 aColor;
            varying vec4 vColor;
            varying vec3 vWorldPos;
            uniform float uPointSize;
            uniform vec2 uResolution;
            void main() {
                vColor = aColor;
                vec4 worldPos = modelMatrix * vec4(position, 1.0);
                vWorldPos = worldPos.xyz;
                vec4 mvPos = viewMatrix * worldPos;
                gl_Position = projectionMatrix * mvPos;
                gl_PointSize = uPointSize * uResolution.y * (1.0 / -mvPos.z);
            }
        `,
        fragmentShader: /*glsl*/`
            varying vec4 vColor;
            varying vec3 vWorldPos;
            uniform vec3 uMouseWorld;
            uniform float uRevealRadius;
            uniform float uRevealSoftness;
            void main() {
                float d = length(gl_PointCoord - 0.5);
                if(d > 0.5) discard;
                float alpha = vColor.a * (1.0 - smoothstep(0.2, 0.5, d));
                if(uRevealRadius > 0.0) {
                    float mouseDist = length(vWorldPos.xy - uMouseWorld.xy);
                    float hide = smoothstep(uRevealRadius * (1.0 - uRevealSoftness), uRevealRadius, mouseDist);
                    alpha *= hide;
                }
                gl_FragColor = vec4(vColor.rgb, alpha);
            }
        `,
        transparent: true,
        depthWrite: false,
        blending: THREE.NormalBlending,
        uniforms: {
            uPointSize: { value: 0.035 },
            uResolution: { value: new THREE.Vector2(viewport.width * viewport.pixelRatio, viewport.height * viewport.pixelRatio) },
            uMouseWorld: { value: new THREE.Vector3(9999, 9999, 9999) },
            uRevealRadius: { value: params.revealEnabled ? params.revealRadius : 0.0 },
            uRevealSoftness: { value: params.revealSoftness },
        },
    })
    const splatCloud = new THREE.Points(splatGeometry, splatMaterial)
    splatCloud.renderOrder = -1
    splatCloud.visible = params.revealEnabled
    scene.add(splatCloud)

    window._splatMaterial = splatMaterial
    window._splatCloud = splatCloud

    const brightIndices = validIndices.filter(idx => {
        const r = plyData.colors[idx * 3 + 0]
        const g = plyData.colors[idx * 3 + 1]
        const b = plyData.colors[idx * 3 + 2]
        return (r * 0.299 + g * 0.587 + b * 0.114) > 0.08
    })
    const sourceIndices = brightIndices.length > 0 ? brightIndices : validIndices

    plyColorData = new Float32Array(particleCount * 3)
    for (let i = 0; i < particleCount; i++) {
        const srcIdx = sourceIndices[Math.floor(Math.random() * sourceIndices.length)]
        sampledPositions[i * 3 + 0] = (plyData.positions[srcIdx * 3 + 0] - cx) * scale - scx
        sampledPositions[i * 3 + 1] = -(plyData.positions[srcIdx * 3 + 1] - cy) * scale - scy
        sampledPositions[i * 3 + 2] = (plyData.positions[srcIdx * 3 + 2] - cz) * scale * depthScale - scz
        plyColorData[i * 3 + 0] = plyData.colors[srcIdx * 3 + 0]
        plyColorData[i * 3 + 1] = plyData.colors[srcIdx * 3 + 1]
        plyColorData[i * 3 + 2] = plyData.colors[srcIdx * 3 + 2]
    }
} else {
    const sourceGeometry = createShapeGeometry(params.shape, params)
    const sourceMesh = new THREE.Mesh(sourceGeometry, new THREE.MeshBasicMaterial())
    const sampler = new MeshSurfaceSampler(sourceMesh).build()

    for (let i = 0; i < particleCount; i++) {
        sampler.sample(tempPosition)
        sampledPositions[i * 3 + 0] = tempPosition.x
        sampledPositions[i * 3 + 1] = tempPosition.y
        sampledPositions[i * 3 + 2] = tempPosition.z
    }
}

// --- GPU computation ---
const { compute } = initCompute(renderer, sampledPositions, particleCount)

// --- Particle system ---
const particleSystem = initParticles(scene, compute, particleCount, plyColorData)

// --- UI controls ---
const { fpsGraph } = initControls({
    particleSystem,
    compute,
    controls,
    renderer,
    bloomPass,
    trailFeedbackMaterial: feedbackMaterial,
    trailOutputMaterial: outputMaterial,
    trailRenderTargetA: renderTargetA,
    trailRenderTargetB: renderTargetB,
})

// --- Render loop ---
const clock = new THREE.Clock()
let previousTime = 0

const frame = () => {
    fpsGraph.begin()

    const elapsedTime = clock.getElapsedTime()
    const deltaTime = Math.min(elapsedTime - previousTime, 0.05)
    previousTime = elapsedTime

    controls.update()
    updateInput(camera, deltaTime)

    // GPGPU uniforms
    const pU = compute.particlesVariable.material.uniforms
    const vU = compute.velocityVariable.material.uniforms

    pU.uTime.value = elapsedTime
    pU.uDeltaTime.value = deltaTime
    pU.uMouse.value.copy(mouseWorld)
    pU.uSuckAmount.value = suckAmount

    vU.uTime.value = elapsedTime
    vU.uDeltaTime.value = deltaTime
    vU.uMouse.value.copy(mouseWorld)
    vU.uSuckAmount.value = suckAmount
    vU.uMouseVelocity.value.copy(smoothedMouseVelocity)

    if (params.morphEnabled) {
        const morphAmount = (Math.sin(elapsedTime * params.morphSpeed) + 1.0) * 0.5
        pU.uMorphAmount.value = morphAmount
        vU.uMorphAmount.value = morphAmount
        vU.uMorphStrength.value = params.morphStrength
    } else {
        pU.uMorphAmount.value = 0
        vU.uMorphAmount.value = 0
        vU.uMorphStrength.value = 0
    }

    compute.computation.compute()
    particleSystem.material.uniforms.uParticlesTexture.value = compute.computation.getCurrentRenderTarget(compute.particlesVariable).texture
    particleSystem.material.uniforms.uTime.value = elapsedTime
    particleSystem.material.uniforms.uMouseWorld.value.copy(mouseWorld)
    if (window._splatMaterial)
        window._splatMaterial.uniforms.uMouseWorld.value.copy(mouseWorld)

    bloomPass.enabled = params.bloomEnabled

    if (params.trailEnabled) {
        renderTrail(renderer, composer, params.bloomEnabled)
    } else if (params.bloomEnabled) {
        composer.renderToScreen = true
        composer.render()
    } else {
        renderer.render(scene, camera)
    }

    fpsGraph.end()
    window.requestAnimationFrame(frame)
}

frame()
