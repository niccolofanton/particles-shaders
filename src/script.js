import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { GPUComputationRenderer } from 'three/addons/misc/GPUComputationRenderer.js'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js'
import { FontLoader } from 'three/addons/loaders/FontLoader.js'
import { MeshSurfaceSampler } from 'three/addons/math/MeshSurfaceSampler.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { Pane } from 'tweakpane'
import * as EssentialsPlugin from '@tweakpane/plugin-essentials'
import particlesVertexShader from './shaders/particles/vertex.glsl'
import particlesFragmentShader from './shaders/particles/fragment.glsl'
import gpgpuParticlesShader from './shaders/gpgpu/particles.glsl'
import gpgpuVelocityShader from './shaders/gpgpu/velocity.glsl'

/**
 * Base
 */
const canvas = document.querySelector('canvas.webgl')
const scene = new THREE.Scene()

/**
 * Params
 */
const STORAGE_KEY = 'particles-shaders-params'
const FOLDERS_KEY = 'particles-shaders-folders'

const defaultParams = {
    // Aspetto
    particleSize: 0.033,
    particleShape: 0,
    shapeSoftness: 0.7,
    particleColor: '#00ffcc',
    colorShift: '#0044ff',
    backgroundColor: '#010a0f',
    opacityVariance: 1.53,
    colorVariance: 2.18,
    sizeVariance: 2.09,
    flashIntensity: 5.9,
    dimIntensity: 1.43,
    // Campo di flusso
    flowInfluence: 0.5,
    flowStrength: 2,
    flowFrequency: 0.5,
    // Mouse
    mouseRadius: 10,
    mouseAspect: 3.0,
    suckStrength: 10.0,
    windStrength: 2.5,
    mouseTrail: 0,
    // Particelle
    particleCount: 20000,
    respawnRate: 0.3,
    // Fisica
    damping: 2.2,
    turbulenceStrength: 3.5,
    turbulenceFrequency: 1.8,
    // Camera
    enableZoom: true,
    enablePan: true,
    enableRotate: true,
    autoRotate: false,
    autoRotateSpeed: 3.7,
    // Bloom
    bloomEnabled: true,
    bloomStrength: 0.72,
    bloomRadius: 0.33,
    bloomThreshold: 0.33,
    // Trail
    trailEnabled: true,
    trailAmount: 33.7,
    trailResolutionScale: 0.75,
    trailBlurAmount: 0.5,
    trailBrightPersist: 0.6,
    trailBlendMode: 0,
    // HDR
    toneMapping: 4,
    exposure: 1.0,
    // Shape
    shape: 'text',
    shapeText: 'SMOKE',
    shapeScale: 1.0,
    // Morph
    morphEnabled: false,
    morphTarget: 'sphere',
    morphSpeed: 0.5,
    morphStrength: 5.0,
}

const params = { ...defaultParams }

// Load saved params from localStorage
try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY))
    if(saved) Object.assign(params, saved)
} catch(e) {}

const saveParams = () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(params))
}

const PRESETS_KEY = 'particles-shaders-presets'

const builtinPresets = {
    'Bioluminescenza': {
        shape: 'sphere', shapeText: 'DEEP', shapeScale: 1.0,
        morphEnabled: false,
        particleSize: 0.033, particleColor: '#00ffcc', colorShift: '#0044ff', backgroundColor: '#010a0f',
        opacityVariance: 1.92, colorVariance: 2.09, sizeVariance: 1.14,
        flashIntensity: 9.9, dimIntensity: 3.0,
        flowInfluence: 1.0, flowStrength: 3.152, flowFrequency: 0.522,
        mouseRadius: 5.54, mouseAspect: 1.5, suckStrength: 6, windStrength: 8, mouseTrail: 0,
        particleCount: 46000, respawnRate: 0.29,
        damping: 2.0, turbulenceStrength: 1.6, turbulenceFrequency: 2.7,
        enableZoom: true, enablePan: true, enableRotate: true,
        autoRotate: true, autoRotateSpeed: 0.8,
        bloomEnabled: true, bloomStrength: 0.6, bloomRadius: 0.3, bloomThreshold: 0.4,
        trailEnabled: true, trailAmount: 40, trailResolutionScale: 0.75, trailBlurAmount: 0.4, trailBrightPersist: 0.5, trailBlendMode: 0,
        toneMapping: 4, exposure: 1.0,
    },
    'Battito': {
        shape: 'heart', shapeText: '', shapeScale: 1.0,
        morphEnabled: false,
        particleSize: 0.06, particleColor: '#ff1144', colorShift: '#ff6688', backgroundColor: '#0a0004',
        opacityVariance: 0.5, colorVariance: 0.4,
        flowInfluence: 0.4, flowStrength: 1.5, flowFrequency: 0.4,
        mouseRadius: 6, mouseAspect: 2.0, suckStrength: 12, windStrength: 5, mouseTrail: 0.3,
        particleCount: 25000, respawnRate: 0.2,
        damping: 1.8, turbulenceStrength: 2.5, turbulenceFrequency: 1.2,
        enableZoom: true, enablePan: true, enableRotate: true,
        autoRotate: true, autoRotateSpeed: 1.5,
        bloomEnabled: true, bloomStrength: 0.65, bloomRadius: 0.35, bloomThreshold: 0.35,
        trailEnabled: true, trailAmount: 35, trailResolutionScale: 0.75, trailBlurAmount: 0.5, trailBrightPersist: 0.5, trailBlendMode: 0,
        toneMapping: 4, exposure: 1.0,
    },
    'Molecola': {
        shape: 'spiral', shapeText: '', shapeScale: 1.2,
        morphEnabled: false,
        particleSize: 0.035, particleColor: '#22ccff', colorShift: '#ff44aa', backgroundColor: '#020210',
        opacityVariance: 0.3, colorVariance: 0.9,
        flowInfluence: 0.6, flowStrength: 2.5, flowFrequency: 0.6,
        mouseRadius: 5, mouseAspect: 1.0, suckStrength: 20, windStrength: 10, mouseTrail: 0.5,
        particleCount: 35000, respawnRate: 0.25,
        damping: 1.5, turbulenceStrength: 3.0, turbulenceFrequency: 2.0,
        enableZoom: true, enablePan: true, enableRotate: true,
        autoRotate: true, autoRotateSpeed: 3.0,
        bloomEnabled: true, bloomStrength: 0.55, bloomRadius: 0.3, bloomThreshold: 0.4,
        trailEnabled: true, trailAmount: 45, trailResolutionScale: 0.75, trailBlurAmount: 0.35, trailBrightPersist: 0.4, trailBlendMode: 0,
        toneMapping: 4, exposure: 1.0,
    },
    'Cosmo': {
        shape: 'torusknot', shapeText: '', shapeScale: 0.9,
        morphEnabled: false,
        particleSize: 0.03, particleColor: '#ffcc44', colorShift: '#ff4400', backgroundColor: '#000000',
        opacityVariance: 0.2, colorVariance: 0.8,
        flowInfluence: 0.9, flowStrength: 6, flowFrequency: 0.5,
        mouseRadius: 10, mouseAspect: 1.0, suckStrength: 25, windStrength: 14, mouseTrail: 0.6,
        particleCount: 45000, respawnRate: 0.4,
        damping: 0.9, turbulenceStrength: 5.5, turbulenceFrequency: 2.5,
        enableZoom: true, enablePan: true, enableRotate: true,
        autoRotate: true, autoRotateSpeed: 2.5,
        bloomEnabled: true, bloomStrength: 0.55, bloomRadius: 0.25, bloomThreshold: 0.4,
        trailEnabled: true, trailAmount: 30, trailResolutionScale: 0.65, trailBlurAmount: 0.25, trailBrightPersist: 0.35, trailBlendMode: 0,
        toneMapping: 4, exposure: 0.95,
    },
    'Metamorfosi': {
        shape: 'text', shapeText: 'LOVE', shapeScale: 1.0,
        morphEnabled: true, morphTarget: 'heart', morphSpeed: 0.3, morphStrength: 8.0,
        particleSize: 0.045, particleColor: '#ff3366', colorShift: '#ffaacc', backgroundColor: '#060008',
        opacityVariance: 0.4, colorVariance: 0.6,
        flowInfluence: 0.3, flowStrength: 0.5, flowFrequency: 0.3,
        mouseRadius: 6, mouseAspect: 2.0, suckStrength: 10, windStrength: 6, mouseTrail: 0.2,
        particleCount: 30000, respawnRate: 0.25,
        damping: 2.5, turbulenceStrength: 1.0, turbulenceFrequency: 0.8,
        enableZoom: true, enablePan: true, enableRotate: true,
        autoRotate: true, autoRotateSpeed: 1.5,
        bloomEnabled: true, bloomStrength: 0.55, bloomRadius: 0.3, bloomThreshold: 0.35,
        trailEnabled: true, trailAmount: 30, trailResolutionScale: 0.75, trailBlurAmount: 0.3, trailBrightPersist: 0.4, trailBlendMode: 0,
        toneMapping: 4, exposure: 1.0,
    },
    'Fantasma': {
        shape: 'text', shapeText: 'BOO', shapeScale: 1.0,
        morphEnabled: false,
        particleSize: 0.1, particleColor: '#ffffff', colorShift: '#8866cc', backgroundColor: '#0a0a12',
        opacityVariance: 0.9, colorVariance: 0.3,
        flowInfluence: 0.7, flowStrength: 0.8, flowFrequency: 0.15,
        mouseRadius: 10, mouseAspect: 5.0, suckStrength: 4, windStrength: 2, mouseTrail: 0,
        particleCount: 15000, respawnRate: 0.08,
        damping: 0.5, turbulenceStrength: 1.0, turbulenceFrequency: 0.4,
        enableZoom: true, enablePan: true, enableRotate: true,
        autoRotate: true, autoRotateSpeed: 0.3,
        bloomEnabled: true, bloomStrength: 0.5, bloomRadius: 0.4, bloomThreshold: 0.35,
        trailEnabled: true, trailAmount: 65, trailResolutionScale: 0.75, trailBlurAmount: 0.7, trailBrightPersist: 0.7, trailBlendMode: 0,
        toneMapping: 4, exposure: 1.1,
    },
}

let userPresets = {}
try {
    userPresets = JSON.parse(localStorage.getItem(PRESETS_KEY)) || {}
} catch(e) {}

const saveUserPresets = () => {
    localStorage.setItem(PRESETS_KEY, JSON.stringify(userPresets))
}

/**
 * Sizes
 */
const isMobile = window.innerWidth < window.innerHeight

const sizes = {
    width: window.innerWidth,
    height: window.innerHeight,
    pixelRatio: Math.min(window.devicePixelRatio, 2)
}

window.addEventListener('resize', () =>
{
    sizes.width = window.innerWidth
    sizes.height = window.innerHeight
    sizes.pixelRatio = Math.min(window.devicePixelRatio, 2)

    if(particles.material)
        particles.material.uniforms.uResolution.value.set(sizes.width * sizes.pixelRatio, sizes.height * sizes.pixelRatio)

    camera.aspect = sizes.width / sizes.height
    camera.updateProjectionMatrix()

    renderer.setSize(sizes.width, sizes.height)
    renderer.setPixelRatio(sizes.pixelRatio)

    composer.setSize(sizes.width, sizes.height)
    composer.setPixelRatio(sizes.pixelRatio)

    const tw = Math.floor(sizes.width * sizes.pixelRatio * params.trailResolutionScale)
    const th = Math.floor(sizes.height * sizes.pixelRatio * params.trailResolutionScale)
    trailRenderTargetA.setSize(tw, th)
    trailRenderTargetB.setSize(tw, th)
    trailFeedbackMaterial.uniforms.texelSize.value.set(1.0 / tw, 1.0 / th)
})

/**
 * Camera
 */
const camera = new THREE.PerspectiveCamera(35, sizes.width / sizes.height, 0.1, 100)
camera.position.set(0, 0, 18)
scene.add(camera)

const controls = new OrbitControls(camera, canvas)
controls.enableDamping = true
controls.enableZoom = params.enableZoom
controls.enablePan = params.enablePan
controls.enableRotate = params.enableRotate
controls.autoRotate = params.autoRotate
controls.autoRotateSpeed = 3.7

/**
 * Mouse interaction
 */
const mouse = new THREE.Vector2(9999, 9999)
const mouseWorld = new THREE.Vector3(9999, 9999, 9999)
const raycaster = new THREE.Raycaster()
const mousePlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0)
const mouseIntersectPoint = new THREE.Vector3()
const tempWorldDir = new THREE.Vector3()

const isOverUI = (event) => event.target.closest('.tp-dfwv')

window.addEventListener('pointermove', (event) =>
{
    if(isOverUI(event))
    {
        mouse.set(9999, 9999)
        mouseWorld.set(9999, 9999, 9999)
        return
    }
    mouse.x = (event.clientX / sizes.width) * 2 - 1
    mouse.y = -(event.clientY / sizes.height) * 2 + 1
})

const previousMouseWorld = new THREE.Vector3(9999, 9999, 9999)
const mouseVelocity = new THREE.Vector3()
const smoothedMouseVelocity = new THREE.Vector3()

let isMouseDown = false
let suckAmount = 0
let activeTouches = 0
let isTouchWindMode = false

if(isMobile)
{
    // Disable orbit controls on mobile — gestures are for particles
    controls.enableRotate = false
    controls.enableZoom = false
    controls.enablePan = false

    canvas.addEventListener('touchstart', (event) => {
        if(isOverUI(event)) return
        activeTouches = event.touches.length
        if(activeTouches === 1)
        {
            // 1 finger = suck
            isMouseDown = true
            isTouchWindMode = false
        }
        else if(activeTouches >= 2)
        {
            // 2 fingers = push (wind) — use midpoint
            isMouseDown = false
            isTouchWindMode = true
            const t0 = event.touches[0]
            const t1 = event.touches[1]
            mouse.x = ((t0.clientX + t1.clientX) / 2 / sizes.width) * 2 - 1
            mouse.y = -((t0.clientY + t1.clientY) / 2 / sizes.height) * 2 + 1
        }
    }, { passive: true })

    canvas.addEventListener('touchmove', (event) => {
        if(isOverUI(event)) return
        if(event.touches.length >= 2)
        {
            const t0 = event.touches[0]
            const t1 = event.touches[1]
            mouse.x = ((t0.clientX + t1.clientX) / 2 / sizes.width) * 2 - 1
            mouse.y = -((t0.clientY + t1.clientY) / 2 / sizes.height) * 2 + 1
        }
        else if(event.touches.length === 1)
        {
            mouse.x = (event.touches[0].clientX / sizes.width) * 2 - 1
            mouse.y = -(event.touches[0].clientY / sizes.height) * 2 + 1
        }
    }, { passive: true })

    canvas.addEventListener('touchend', (event) => {
        activeTouches = event.touches.length
        if(activeTouches === 0)
        {
            isMouseDown = false
            isTouchWindMode = false
            mouse.set(9999, 9999)
            mouseWorld.set(9999, 9999, 9999)
        }
        else if(activeTouches === 1)
        {
            // Went from 2 fingers to 1 — switch to suck
            isMouseDown = true
            isTouchWindMode = false
            mouse.x = (event.touches[0].clientX / sizes.width) * 2 - 1
            mouse.y = -(event.touches[0].clientY / sizes.height) * 2 + 1
        }
    }, { passive: true })
}
else
{
    window.addEventListener('pointerdown', (event) => { if(!isOverUI(event)) isMouseDown = true })
    window.addEventListener('pointerup', () => { isMouseDown = false })
}

window.addEventListener('pointerleave', () =>
{
    isMouseDown = false
    isTouchWindMode = false
    mouseWorld.set(9999, 9999, 9999)
})

/**
 * Renderer
 */
const renderer = new THREE.WebGLRenderer({
    canvas: canvas,
    antialias: true,
})
renderer.setSize(sizes.width, sizes.height)
renderer.setPixelRatio(sizes.pixelRatio)
renderer.setClearColor(params.backgroundColor)
renderer.toneMapping = params.toneMapping
renderer.toneMappingExposure = params.exposure
renderer.outputColorSpace = THREE.SRGBColorSpace

/**
 * Post-processing
 */
const composer = new EffectComposer(renderer)
const renderPass = new RenderPass(scene, camera)
composer.addPass(renderPass)

const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(sizes.width, sizes.height),
    params.bloomStrength,
    params.bloomRadius,
    params.bloomThreshold,
)
composer.addPass(bloomPass)

const outputPass = new OutputPass()
composer.addPass(outputPass)

/**
 * Trail Effect (persistence / image trail)
 */
const trailRTOptions = {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    stencilBuffer: false,
    depthBuffer: false,
    type: THREE.HalfFloatType,
}

const trailRTWidth = Math.floor(sizes.width * sizes.pixelRatio * params.trailResolutionScale)
const trailRTHeight = Math.floor(sizes.height * sizes.pixelRatio * params.trailResolutionScale)
let trailRenderTargetA = new THREE.WebGLRenderTarget(trailRTWidth, trailRTHeight, trailRTOptions)
let trailRenderTargetB = new THREE.WebGLRenderTarget(trailRTWidth, trailRTHeight, trailRTOptions)

// Minimal fullscreen quad for ping-pong feedback
const trailFeedbackScene = new THREE.Scene()
const trailFeedbackCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
const trailFeedbackMaterial = new THREE.ShaderMaterial({
    uniforms: {
        currentFrame: { value: null },
        previousFrame: { value: null },
        trailAmount: { value: params.trailAmount / 100 },
        blurAmount: { value: params.trailBlurAmount },
        brightPersist: { value: params.trailBrightPersist },
        blendMode: { value: params.trailBlendMode },
        texelSize: { value: new THREE.Vector2(1.0 / trailRTWidth, 1.0 / trailRTHeight) },
    },
    vertexShader: /*glsl*/`
        varying vec2 vUv;
        void main() {
            vUv = uv;
            gl_Position = vec4(position, 1.0);
        }
    `,
    fragmentShader: /*glsl*/`
        uniform sampler2D currentFrame;
        uniform sampler2D previousFrame;
        uniform float trailAmount;
        uniform float blurAmount;
        uniform float brightPersist;
        uniform int blendMode;
        uniform vec2 texelSize;
        varying vec2 vUv;

        vec3 sampleBlurred(sampler2D tex, vec2 uv) {
            // 3x3 gaussian-weighted blur
            vec3 sum = vec3(0.0);
            sum += texture2D(tex, uv + vec2(-1.0, -1.0) * texelSize).rgb * 0.0625;
            sum += texture2D(tex, uv + vec2( 0.0, -1.0) * texelSize).rgb * 0.125;
            sum += texture2D(tex, uv + vec2( 1.0, -1.0) * texelSize).rgb * 0.0625;
            sum += texture2D(tex, uv + vec2(-1.0,  0.0) * texelSize).rgb * 0.125;
            sum += texture2D(tex, uv).rgb * 0.25;
            sum += texture2D(tex, uv + vec2( 1.0,  0.0) * texelSize).rgb * 0.125;
            sum += texture2D(tex, uv + vec2(-1.0,  1.0) * texelSize).rgb * 0.0625;
            sum += texture2D(tex, uv + vec2( 0.0,  1.0) * texelSize).rgb * 0.125;
            sum += texture2D(tex, uv + vec2( 1.0,  1.0) * texelSize).rgb * 0.0625;
            return sum;
        }

        void main() {
            vec3 current = texture2D(currentFrame, vUv).rgb;
            vec3 prevSharp = texture2D(previousFrame, vUv).rgb;
            vec3 prevBlurred = sampleBlurred(previousFrame, vUv);
            vec3 previous = mix(prevSharp, prevBlurred, blurAmount);

            // Luminance-based decay: brighter areas persist longer
            float lum = dot(previous, vec3(0.2126, 0.7152, 0.0722));
            float decay = trailAmount + brightPersist * lum;
            decay = clamp(decay, 0.0, 0.995);

            vec3 result;
            if (blendMode == 0) {
                // Max: keeps luminous peaks, natural glow decay
                result = max(current, previous * decay);
            } else if (blendMode == 1) {
                // Screen: additive-like but clamped, bright and airy
                vec3 faded = previous * decay;
                result = current + faded - current * faded;
            } else {
                // Linear mix: original behavior with enhanced decay
                result = mix(current, previous, decay);
            }

            gl_FragColor = vec4(result, 1.0);
        }
    `,
    depthTest: false,
    depthWrite: false,
})
trailFeedbackScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), trailFeedbackMaterial))


/**
 * Load font and create source geometry based on shape param
 */
const fontLoader = new FontLoader()
const font = await fontLoader.loadAsync('https://threejs.org/examples/fonts/helvetiker_bold.typeface.json')

const createTextGeometry = (text, size = 2) => {
    if(isMobile && text.length > 2)
    {
        const letters = text.split('')
        const letterSize = size * 0.8
        const letterSpacing = size * 1.0
        const totalHeight = letters.length * letterSpacing
        const geometries = []
        letters.forEach((letter, i) => {
            const geo = new TextGeometry(letter, {
                font, size: letterSize, depth: size * 0.15,
                curveSegments: 12, bevelEnabled: true,
                bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 3
            })
            geo.center()
            geo.translate(0, (totalHeight / 2) - i * letterSpacing - letterSpacing / 2, 0)
            geometries.push(geo)
        })
        const merged = mergeGeometries(geometries)
        merged.center()
        return merged
    }
    const geo = new TextGeometry(text, {
        font, size, depth: size * 0.2,
        curveSegments: 12, bevelEnabled: true,
        bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 3
    })
    geo.center()
    return geo
}

const createShapeGeometry = (shape) => {
    const s = params.shapeScale
    switch(shape)
    {
        case 'sphere':
            return new THREE.SphereGeometry(2.5 * s, 64, 64)
        case 'torusknot':
            return new THREE.TorusKnotGeometry(2.0 * s, 0.6 * s, 200, 32)
        case 'torus':
            return new THREE.TorusGeometry(2.5 * s, 0.8 * s, 32, 100)
        case 'heart': {
            // Heart curve sampled as a tube
            const heartShape = new THREE.Shape()
            const x = 0, y = 0
            heartShape.moveTo(x, y + 1.5)
            heartShape.bezierCurveTo(x, y + 2.4, x - 1.2, y + 3.3, x - 2.5, y + 3.3)
            heartShape.bezierCurveTo(x - 4.5, y + 3.3, x - 4.5, y + 1.2, x - 4.5, y + 1.2)
            heartShape.bezierCurveTo(x - 4.5, y, x - 3.5, y - 1.5, x, y - 3.6)
            heartShape.bezierCurveTo(x + 3.5, y - 1.5, x + 4.5, y, x + 4.5, y + 1.2)
            heartShape.bezierCurveTo(x + 4.5, y + 1.2, x + 4.5, y + 3.3, x + 2.5, y + 3.3)
            heartShape.bezierCurveTo(x + 1.2, y + 3.3, x, y + 2.4, x, y + 1.5)
            const extrudeSettings = { depth: 0.8 * s, bevelEnabled: true, bevelSize: 0.2, bevelThickness: 0.2, bevelSegments: 4 }
            const geo = new THREE.ExtrudeGeometry(heartShape, extrudeSettings)
            geo.scale(0.55 * s, 0.55 * s, 0.55 * s)
            geo.center()
            return geo
        }
        case 'spiral': {
            // DNA-like double helix as merged torus segments
            const geometries = []
            const turns = 4, pointsPerTurn = 30
            const total = turns * pointsPerTurn
            const radius = 1.5 * s, rise = 0.12 * s, dotSize = 0.12 * s
            for(let i = 0; i < total; i++) {
                const t = (i / total) * Math.PI * 2 * turns
                const y = (i / total - 0.5) * turns * rise * pointsPerTurn
                // Strand 1
                const sphere1 = new THREE.SphereGeometry(dotSize, 6, 6)
                sphere1.translate(Math.cos(t) * radius, y, Math.sin(t) * radius)
                geometries.push(sphere1)
                // Strand 2 (offset by PI)
                const sphere2 = new THREE.SphereGeometry(dotSize, 6, 6)
                sphere2.translate(Math.cos(t + Math.PI) * radius, y, Math.sin(t + Math.PI) * radius)
                geometries.push(sphere2)
            }
            const merged = mergeGeometries(geometries)
            merged.center()
            return merged
        }
        case 'icosahedron':
            return new THREE.IcosahedronGeometry(3.0 * s, 1)
        case 'octahedron':
            return new THREE.OctahedronGeometry(3.0 * s, 1)
        case 'text':
        default:
            return createTextGeometry(params.shapeText || 'SMOKE')
    }
}

const sourceGeometry = createShapeGeometry(params.shape)

/**
 * Sample points on surface
 */
const sourceMesh = new THREE.Mesh(sourceGeometry, new THREE.MeshBasicMaterial())
const sampler = new MeshSurfaceSampler(sourceMesh).build()
const particleCount = params.particleCount
const sampledPositions = new Float32Array(particleCount * 3)
const tempPosition = new THREE.Vector3()

for(let i = 0; i < particleCount; i++)
{
    sampler.sample(tempPosition)
    sampledPositions[i * 3 + 0] = tempPosition.x
    sampledPositions[i * 3 + 1] = tempPosition.y
    sampledPositions[i * 3 + 2] = tempPosition.z
}

/**
 * Base geometry
 */
const baseGeometry = {}
baseGeometry.instance = new THREE.BufferGeometry()
baseGeometry.instance.setAttribute('position', new THREE.BufferAttribute(sampledPositions, 3))
baseGeometry.count = particleCount

/**
 * GPU Compute
 */
const gpgpu = {}
gpgpu.size = Math.ceil(Math.sqrt(baseGeometry.count))
gpgpu.computation = new GPUComputationRenderer(gpgpu.size, gpgpu.size, renderer)

const baseParticlesTexture = gpgpu.computation.createTexture()

for(let i = 0; i < baseGeometry.count; i++)
{
    const i3 = i * 3
    const i4 = i * 4
    baseParticlesTexture.image.data[i4 + 0] = sampledPositions[i3 + 0]
    baseParticlesTexture.image.data[i4 + 1] = sampledPositions[i3 + 1]
    baseParticlesTexture.image.data[i4 + 2] = sampledPositions[i3 + 2]
    baseParticlesTexture.image.data[i4 + 3] = Math.random()
}

// Morph target: second geometry
const morphGeometry = createShapeGeometry(params.morphTarget)
const morphMesh = new THREE.Mesh(morphGeometry, new THREE.MeshBasicMaterial())
const morphSampler = new MeshSurfaceSampler(morphMesh).build()
const morphPositions = new Float32Array(particleCount * 3)

for(let i = 0; i < particleCount; i++)
{
    morphSampler.sample(tempPosition)
    morphPositions[i * 3 + 0] = tempPosition.x
    morphPositions[i * 3 + 1] = tempPosition.y
    morphPositions[i * 3 + 2] = tempPosition.z
}

const baseMorphTexture = gpgpu.computation.createTexture()
for(let i = 0; i < particleCount; i++)
{
    const i3 = i * 3
    const i4 = i * 4
    baseMorphTexture.image.data[i4 + 0] = morphPositions[i3 + 0]
    baseMorphTexture.image.data[i4 + 1] = morphPositions[i3 + 1]
    baseMorphTexture.image.data[i4 + 2] = morphPositions[i3 + 2]
    baseMorphTexture.image.data[i4 + 3] = 0
}

const baseVelocityTexture = gpgpu.computation.createTexture()

gpgpu.particlesVariable = gpgpu.computation.addVariable('uParticles', gpgpuParticlesShader, baseParticlesTexture)
gpgpu.velocityVariable = gpgpu.computation.addVariable('uVelocity', gpgpuVelocityShader, baseVelocityTexture)

gpgpu.computation.setVariableDependencies(gpgpu.particlesVariable, [ gpgpu.particlesVariable, gpgpu.velocityVariable ])
gpgpu.computation.setVariableDependencies(gpgpu.velocityVariable, [ gpgpu.velocityVariable, gpgpu.particlesVariable ])

// Particles uniforms
gpgpu.particlesVariable.material.uniforms.uTime = new THREE.Uniform(0)
gpgpu.particlesVariable.material.uniforms.uDeltaTime = new THREE.Uniform(0)
gpgpu.particlesVariable.material.uniforms.uBase = new THREE.Uniform(baseParticlesTexture)
gpgpu.particlesVariable.material.uniforms.uMouse = new THREE.Uniform(new THREE.Vector3(9999, 9999, 9999))
gpgpu.particlesVariable.material.uniforms.uMouseRadius = new THREE.Uniform(params.mouseRadius)
gpgpu.particlesVariable.material.uniforms.uMouseAspect = new THREE.Uniform(params.mouseAspect)
gpgpu.particlesVariable.material.uniforms.uSuckAmount = new THREE.Uniform(0)
gpgpu.particlesVariable.material.uniforms.uMouseTrail = new THREE.Uniform(params.mouseTrail)
gpgpu.particlesVariable.material.uniforms.uDecayRate = new THREE.Uniform(params.respawnRate)
gpgpu.particlesVariable.material.uniforms.uBase2 = new THREE.Uniform(baseMorphTexture)
gpgpu.particlesVariable.material.uniforms.uMorphAmount = new THREE.Uniform(0)

// Velocity uniforms
gpgpu.velocityVariable.material.uniforms.uTime = new THREE.Uniform(0)
gpgpu.velocityVariable.material.uniforms.uDeltaTime = new THREE.Uniform(0)
gpgpu.velocityVariable.material.uniforms.uBase = new THREE.Uniform(baseParticlesTexture)
gpgpu.velocityVariable.material.uniforms.uMouse = new THREE.Uniform(new THREE.Vector3(9999, 9999, 9999))
gpgpu.velocityVariable.material.uniforms.uMouseRadius = new THREE.Uniform(params.mouseRadius)
gpgpu.velocityVariable.material.uniforms.uMouseAspect = new THREE.Uniform(params.mouseAspect)
gpgpu.velocityVariable.material.uniforms.uSuckAmount = new THREE.Uniform(0)
gpgpu.velocityVariable.material.uniforms.uSuckStrength = new THREE.Uniform(params.suckStrength)
gpgpu.velocityVariable.material.uniforms.uMouseVelocity = new THREE.Uniform(new THREE.Vector3())
gpgpu.velocityVariable.material.uniforms.uWindStrength = new THREE.Uniform(params.windStrength)
gpgpu.velocityVariable.material.uniforms.uDamping = new THREE.Uniform(params.damping)
gpgpu.velocityVariable.material.uniforms.uTurbulenceStrength = new THREE.Uniform(params.turbulenceStrength)
gpgpu.velocityVariable.material.uniforms.uTurbulenceFrequency = new THREE.Uniform(params.turbulenceFrequency)
gpgpu.velocityVariable.material.uniforms.uFlowFieldFrequency = new THREE.Uniform(params.flowFrequency)
gpgpu.velocityVariable.material.uniforms.uFlowFieldStrength = new THREE.Uniform(params.flowStrength)
gpgpu.velocityVariable.material.uniforms.uFlowFieldInfluence = new THREE.Uniform(params.flowInfluence)
gpgpu.velocityVariable.material.uniforms.uBase2 = new THREE.Uniform(baseMorphTexture)
gpgpu.velocityVariable.material.uniforms.uMorphAmount = new THREE.Uniform(0)
gpgpu.velocityVariable.material.uniforms.uMorphStrength = new THREE.Uniform(params.morphEnabled ? params.morphStrength : 0)

gpgpu.computation.init()

/**
 * Particles
 */
const particles = {}

const particlesUvArray = new Float32Array(baseGeometry.count * 2)
const sizesArray = new Float32Array(baseGeometry.count)

for(let y = 0; y < gpgpu.size; y++)
{
    for(let x = 0; x < gpgpu.size; x++)
    {
        const i = (y * gpgpu.size + x)
        const i2 = i * 2
        particlesUvArray[i2 + 0] = (x + 0.5) / gpgpu.size
        particlesUvArray[i2 + 1] = (y + 0.5) / gpgpu.size
        sizesArray[i] = Math.random()
    }
}

particles.geometry = new THREE.BufferGeometry()
particles.geometry.setDrawRange(0, baseGeometry.count)
particles.geometry.setAttribute('aParticlesUv', new THREE.BufferAttribute(particlesUvArray, 2))
particles.geometry.setAttribute('aSize', new THREE.BufferAttribute(sizesArray, 1))

const colorFromHex = (hex) =>
{
    const c = new THREE.Color(hex)
    return new THREE.Vector3(c.r, c.g, c.b)
}

particles.material = new THREE.ShaderMaterial({
    vertexShader: particlesVertexShader,
    fragmentShader: particlesFragmentShader,
    transparent: true,
    depthWrite: false,
    uniforms:
    {
        uSize: new THREE.Uniform(params.particleSize),
        uResolution: new THREE.Uniform(new THREE.Vector2(sizes.width * sizes.pixelRatio, sizes.height * sizes.pixelRatio)),
        uParticlesTexture: new THREE.Uniform(),
        uColor: new THREE.Uniform(colorFromHex(params.particleColor)),
        uColorShift: new THREE.Uniform(colorFromHex(params.colorShift)),
        uTime: new THREE.Uniform(0),
        uOpacityVariance: new THREE.Uniform(params.opacityVariance),
        uColorVariance: new THREE.Uniform(params.colorVariance),
        uSizeVariance: new THREE.Uniform(params.sizeVariance),
        uFlashIntensity: new THREE.Uniform(params.flashIntensity),
        uDimIntensity: new THREE.Uniform(params.dimIntensity),
        uParticleShape: new THREE.Uniform(params.particleShape),
        uShapeSoftness: new THREE.Uniform(params.shapeSoftness),
    }
})

particles.points = new THREE.Points(particles.geometry, particles.material)
scene.add(particles.points)

/**
 * Tweakpane
 */
const pane = new Pane({ title: 'Controlli' })
pane.registerPlugin(EssentialsPlugin)

// Load saved folder state
let savedFolders = {}
try {
    savedFolders = JSON.parse(localStorage.getItem(FOLDERS_KEY)) || {}
} catch(e) {}
const folderExpanded = (key, fallback = true) => savedFolders[key] !== undefined ? savedFolders[key] : fallback

// --- Preset ---
const presetFolder = pane.addFolder({ title: 'Preset', expanded: folderExpanded('presetFolder') })

const rebuildPresetButtons = () => {
    // Remove all existing children except the save button (last child)
    const children = [...presetFolder.children]
    children.forEach(c => presetFolder.remove(c))

    // Builtin presets (full config)
    for(const [name, preset] of Object.entries(builtinPresets))
    {
        presetFolder.addButton({ title: name }).on('click', () => {
            const needsReload = (preset.particleCount && preset.particleCount !== params.particleCount)
                || (preset.shape && preset.shape !== params.shape)
                || (preset.shapeText && preset.shapeText !== params.shapeText)
                || (preset.shapeScale && preset.shapeScale !== params.shapeScale)
                || (preset.morphTarget && preset.morphTarget !== params.morphTarget)
            Object.assign(params, defaultParams, preset)
            saveParams()
            if(needsReload) { location.reload(); return }
            applyParams()
        })
    }

    // Separator
    presetFolder.addBlade({ view: 'separator' })

    // User presets (full config)
    for(const [name, preset] of Object.entries(userPresets))
    {
        const btn = presetFolder.addButton({ title: `★ ${name}` }).on('click', () => {
            const needsReload = (preset.particleCount && preset.particleCount !== params.particleCount)
                || (preset.shape && preset.shape !== params.shape)
                || (preset.shapeText && preset.shapeText !== params.shapeText)
                || (preset.shapeScale && preset.shapeScale !== params.shapeScale)
                || (preset.morphTarget && preset.morphTarget !== params.morphTarget)
            Object.assign(params, defaultParams, preset)
            saveParams()
            if(needsReload) { location.reload(); return }
            applyParams()
        })
        // Long-press / right-click to delete
        btn.element.addEventListener('contextmenu', (e) => {
            e.preventDefault()
            if(!confirm(`Eliminare il preset "${name}"?`)) return
            delete userPresets[name]
            saveUserPresets()
            rebuildPresetButtons()
        })
    }

    // Save preset button
    presetFolder.addBlade({ view: 'separator' })
    presetFolder.addButton({ title: '+ Salva preset corrente' }).on('click', () => {
        const name = prompt('Nome del preset:')
        if(!name || !name.trim()) return
        const trimmed = name.trim()
        if(builtinPresets[trimmed]) {
            alert('Non puoi sovrascrivere un preset predefinito.')
            return
        }
        if(userPresets[trimmed] && !confirm(`Il preset "${trimmed}" esiste già. Sovrascrivere?`)) return
        userPresets[trimmed] = { ...params }
        saveUserPresets()
        rebuildPresetButtons()
    })
}

rebuildPresetButtons()

// --- Particelle ---
const particlesFolder = pane.addFolder({ title: 'Particelle', expanded: folderExpanded('particlesFolder') })
particlesFolder.addBinding(params, 'shape', {
    label: 'Forma', options: {
        'Testo': 'text', 'Sfera': 'sphere', 'Torus Knot': 'torusknot',
        'Toro': 'torus', 'Cuore': 'heart', 'Spirale DNA': 'spiral',
        'Icosaedro': 'icosahedron', 'Ottaedro': 'octahedron',
    }
}).on('change', (e) => { saveParams(); location.reload() })
particlesFolder.addBinding(params, 'shapeText', { label: 'Testo' })
    .on('change', (e) => { if(params.shape === 'text') { saveParams(); location.reload() } })
particlesFolder.addBinding(params, 'shapeScale', { label: 'Scala forma', min: 0.3, max: 3, step: 0.1 })
    .on('change', (e) => { saveParams(); location.reload() })
particlesFolder.addBinding(params, 'particleCount', { label: 'Numero particelle', min: 1000, max: 100000, step: 1000 })
    .on('change', (e) => {
        params.particleCount = e.value
        saveParams()
        location.reload()
    })
particlesFolder.addBinding(params, 'respawnRate', { label: 'Velocità respawn', min: 0.01, max: 2, step: 0.01 })
    .on('change', (e) => { gpgpu.particlesVariable.material.uniforms.uDecayRate.value = e.value })

// --- Morph ---
const morphFolder = pane.addFolder({ title: 'Morph', expanded: folderExpanded('morphFolder') })
morphFolder.addBinding(params, 'morphEnabled', { label: 'Attivo' })
morphFolder.addBinding(params, 'morphTarget', {
    label: 'Target', options: {
        'Sfera': 'sphere', 'Torus Knot': 'torusknot', 'Toro': 'torus',
        'Cuore': 'heart', 'Spirale DNA': 'spiral', 'Icosaedro': 'icosahedron',
        'Ottaedro': 'octahedron', 'Testo': 'text',
    }
}).on('change', (e) => { saveParams(); location.reload() })
morphFolder.addBinding(params, 'morphSpeed', { label: 'Velocità', min: 0.05, max: 3, step: 0.05 })
morphFolder.addBinding(params, 'morphStrength', { label: 'Forza attrazione', min: 0.5, max: 20, step: 0.5 })

// --- Aspetto ---
const aspectFolder = pane.addFolder({ title: 'Aspetto', expanded: folderExpanded('aspectFolder') })
aspectFolder.addBinding(params, 'particleShape', {
    label: 'Forma',
    options: { 'Cerchio': 0, 'Quadrato': 1, 'Diamante': 2, 'Stella': 3, 'Anello': 4 }
}).on('change', (e) => { particles.material.uniforms.uParticleShape.value = e.value })
aspectFolder.addBinding(params, 'shapeSoftness', { label: 'Morbidezza bordo', min: 0, max: 1, step: 0.01 })
    .on('change', (e) => { particles.material.uniforms.uShapeSoftness.value = e.value })
aspectFolder.addBinding(params, 'particleSize', { label: 'Dimensione', min: 0, max: 1, step: 0.001 })
    .on('change', (e) => { particles.material.uniforms.uSize.value = e.value })
aspectFolder.addBinding(params, 'particleColor', { label: 'Colore particelle', view: 'color' })
    .on('change', (e) => { particles.material.uniforms.uColor.value = colorFromHex(e.value) })
aspectFolder.addBinding(params, 'colorShift', { label: 'Colore secondario', view: 'color' })
    .on('change', (e) => { particles.material.uniforms.uColorShift.value = colorFromHex(e.value) })
aspectFolder.addBinding(params, 'colorVariance', { label: 'Varianza colore', min: 0, max: 3, step: 0.01 })
    .on('change', (e) => { particles.material.uniforms.uColorVariance.value = e.value })
aspectFolder.addBinding(params, 'opacityVariance', { label: 'Varianza opacità', min: 0, max: 3, step: 0.01 })
    .on('change', (e) => { particles.material.uniforms.uOpacityVariance.value = e.value })
aspectFolder.addBinding(params, 'sizeVariance', { label: 'Varianza dimensione', min: 0, max: 3, step: 0.01 })
    .on('change', (e) => { particles.material.uniforms.uSizeVariance.value = e.value })
aspectFolder.addBinding(params, 'flashIntensity', { label: 'Flash luce', min: 0, max: 15, step: 0.1 })
    .on('change', (e) => { particles.material.uniforms.uFlashIntensity.value = e.value })
aspectFolder.addBinding(params, 'dimIntensity', { label: 'Ombra casuale', min: 0, max: 3, step: 0.01 })
    .on('change', (e) => { particles.material.uniforms.uDimIntensity.value = e.value })
aspectFolder.addBinding(params, 'backgroundColor', { label: 'Colore sfondo', view: 'color' })
    .on('change', (e) => { renderer.setClearColor(e.value) })

// --- Campo di flusso ---
const flowFolder = pane.addFolder({ title: 'Campo di flusso', expanded: folderExpanded('flowFolder') })
flowFolder.addBinding(params, 'flowInfluence', { label: 'Influenza', min: 0, max: 1, step: 0.001 })
    .on('change', (e) => { gpgpu.velocityVariable.material.uniforms.uFlowFieldInfluence.value = e.value })
flowFolder.addBinding(params, 'flowStrength', { label: 'Intensit\u00e0', min: 0, max: 10, step: 0.001 })
    .on('change', (e) => { gpgpu.velocityVariable.material.uniforms.uFlowFieldStrength.value = e.value })
flowFolder.addBinding(params, 'flowFrequency', { label: 'Frequenza', min: 0, max: 1, step: 0.001 })
    .on('change', (e) => { gpgpu.velocityVariable.material.uniforms.uFlowFieldFrequency.value = e.value })

// --- Mouse ---
const mouseFolder = pane.addFolder({ title: 'Interazione mouse', expanded: folderExpanded('mouseFolder') })
mouseFolder.addBinding(params, 'mouseRadius', { label: 'Raggio', min: 0, max: 10, step: 0.01 })
    .on('change', (e) => {
        gpgpu.particlesVariable.material.uniforms.uMouseRadius.value = e.value
        gpgpu.velocityVariable.material.uniforms.uMouseRadius.value = e.value
    })
mouseFolder.addBinding(params, 'mouseAspect', { label: 'Larghezza barra', min: 1, max: 10, step: 0.1 })
    .on('change', (e) => {
        gpgpu.particlesVariable.material.uniforms.uMouseAspect.value = e.value
        gpgpu.velocityVariable.material.uniforms.uMouseAspect.value = e.value
    })
mouseFolder.addBinding(params, 'suckStrength', { label: 'Forza risucchio', min: 0, max: 30, step: 0.1 })
    .on('change', (e) => { gpgpu.velocityVariable.material.uniforms.uSuckStrength.value = e.value })
mouseFolder.addBinding(params, 'windStrength', { label: 'Forza vento', min: 0, max: 20, step: 0.1 })
    .on('change', (e) => { gpgpu.velocityVariable.material.uniforms.uWindStrength.value = e.value })
mouseFolder.addBinding(params, 'mouseTrail', { label: 'Scia', min: 0, max: 1, step: 0.01 })
    .on('change', (e) => { gpgpu.particlesVariable.material.uniforms.uMouseTrail.value = e.value })

// --- Fisica ---
const physicsFolder = pane.addFolder({ title: 'Fisica', expanded: folderExpanded('physicsFolder') })
physicsFolder.addBinding(params, 'damping', { label: 'Attrito (meno = pi\u00f9 inerzia)', min: 0, max: 10, step: 0.1 })
    .on('change', (e) => { gpgpu.velocityVariable.material.uniforms.uDamping.value = e.value })
physicsFolder.addBinding(params, 'turbulenceStrength', { label: 'Turbolenza', min: 0, max: 10, step: 0.1 })
    .on('change', (e) => { gpgpu.velocityVariable.material.uniforms.uTurbulenceStrength.value = e.value })
physicsFolder.addBinding(params, 'turbulenceFrequency', { label: 'Frequenza turbolenza', min: 0, max: 10, step: 0.1 })
    .on('change', (e) => { gpgpu.velocityVariable.material.uniforms.uTurbulenceFrequency.value = e.value })

// --- Camera ---
const cameraFolder = pane.addFolder({ title: 'Camera', expanded: folderExpanded('cameraFolder') })
cameraFolder.addBinding(params, 'enableRotate', { label: 'Rotazione' })
    .on('change', (e) => { controls.enableRotate = e.value })
cameraFolder.addBinding(params, 'enableZoom', { label: 'Zoom' })
    .on('change', (e) => { controls.enableZoom = e.value })
cameraFolder.addBinding(params, 'enablePan', { label: 'Pan' })
    .on('change', (e) => { controls.enablePan = e.value })
cameraFolder.addBinding(params, 'autoRotate', { label: 'Rotazione automatica' })
    .on('change', (e) => { controls.autoRotate = e.value })
cameraFolder.addBinding(params, 'autoRotateSpeed', { label: 'Velocità rotazione', min: 0, max: 10, step: 0.1 })
    .on('change', (e) => { controls.autoRotateSpeed = e.value })

// --- Bloom ---
const bloomFolder = pane.addFolder({ title: 'Bloom', expanded: folderExpanded('bloomFolder') })
bloomFolder.addBinding(params, 'bloomEnabled', { label: 'Attivo' })
bloomFolder.addBinding(params, 'bloomStrength', { label: 'Intensit\u00e0', min: 0, max: 3, step: 0.01 })
    .on('change', (e) => { bloomPass.strength = e.value })
bloomFolder.addBinding(params, 'bloomRadius', { label: 'Raggio', min: 0, max: 2, step: 0.01 })
    .on('change', (e) => { bloomPass.radius = e.value })
bloomFolder.addBinding(params, 'bloomThreshold', { label: 'Soglia', min: 0, max: 1, step: 0.01 })
    .on('change', (e) => { bloomPass.threshold = e.value })

// --- HDR / Tone Mapping ---
const hdrFolder = pane.addFolder({ title: 'HDR / Tone Mapping', expanded: folderExpanded('hdrFolder') })
hdrFolder.addBinding(params, 'toneMapping', {
    label: 'Tone Mapping',
    options: {
        'Nessuno': 0,
        'Lineare': 1,
        'Reinhard': 2,
        'Cineon': 3,
        'ACES Filmic': 4,
        'AgX': 5,
        'Neutral': 6,
    }
}).on('change', (e) => { renderer.toneMapping = e.value })
hdrFolder.addBinding(params, 'exposure', { label: 'Esposizione', min: 0.1, max: 5, step: 0.01 })
    .on('change', (e) => { renderer.toneMappingExposure = e.value })

// --- Trail ---
const trailFolder = pane.addFolder({ title: 'Trail (Persistenza)', expanded: folderExpanded('trailFolder') })
trailFolder.addBinding(params, 'trailEnabled', { label: 'Attivo' })
trailFolder.addBinding(params, 'trailBlendMode', { label: 'Blend mode', options: { 'Max (glow)': 0, 'Screen (additivo)': 1, 'Lineare (classico)': 2 } })
    .on('change', (e) => { trailFeedbackMaterial.uniforms.blendMode.value = e.value })
trailFolder.addBinding(params, 'trailAmount', { label: 'Persistenza', min: 0, max: 99.9, step: 0.1 })
    .on('change', (e) => { trailFeedbackMaterial.uniforms.trailAmount.value = e.value / 100 })
trailFolder.addBinding(params, 'trailBrightPersist', { label: 'Persist. luminosità', min: 0, max: 1, step: 0.01 })
    .on('change', (e) => { trailFeedbackMaterial.uniforms.brightPersist.value = e.value })
trailFolder.addBinding(params, 'trailBlurAmount', { label: 'Diffusione', min: 0, max: 1, step: 0.01 })
    .on('change', (e) => { trailFeedbackMaterial.uniforms.blurAmount.value = e.value })
trailFolder.addBinding(params, 'trailResolutionScale', { label: 'Scala risoluzione', min: 0.1, max: 1, step: 0.05 })
    .on('change', (e) => {
        const tw = Math.floor(sizes.width * sizes.pixelRatio * e.value)
        const th = Math.floor(sizes.height * sizes.pixelRatio * e.value)
        trailRenderTargetA.setSize(tw, th)
        trailRenderTargetB.setSize(tw, th)
        trailFeedbackMaterial.uniforms.texelSize.value.set(1.0 / tw, 1.0 / th)
    })

// --- Azioni ---
const actionsFolder = pane.addFolder({ title: 'Azioni', expanded: folderExpanded('actionsFolder') })
actionsFolder.addButton({ title: 'Esporta configurazione' }).on('click', () => {
    const json = JSON.stringify(params, null, 2)
    const blob = new Blob([json], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'particles-config.json'
    a.click()
    URL.revokeObjectURL(url)
})
// Apply current params to all uniforms and controls
const applyParams = () => {
    renderer.setClearColor(params.backgroundColor)
    particles.material.uniforms.uSize.value = params.particleSize
    particles.material.uniforms.uColor.value = colorFromHex(params.particleColor)
    particles.material.uniforms.uColorShift.value = colorFromHex(params.colorShift)
    particles.material.uniforms.uColorVariance.value = params.colorVariance
    particles.material.uniforms.uOpacityVariance.value = params.opacityVariance
    particles.material.uniforms.uSizeVariance.value = params.sizeVariance
    particles.material.uniforms.uFlashIntensity.value = params.flashIntensity
    particles.material.uniforms.uDimIntensity.value = params.dimIntensity
    particles.material.uniforms.uParticleShape.value = params.particleShape
    particles.material.uniforms.uShapeSoftness.value = params.shapeSoftness
    gpgpu.velocityVariable.material.uniforms.uFlowFieldInfluence.value = params.flowInfluence
    gpgpu.velocityVariable.material.uniforms.uFlowFieldStrength.value = params.flowStrength
    gpgpu.velocityVariable.material.uniforms.uFlowFieldFrequency.value = params.flowFrequency
    gpgpu.particlesVariable.material.uniforms.uMouseRadius.value = params.mouseRadius
    gpgpu.velocityVariable.material.uniforms.uMouseRadius.value = params.mouseRadius
    gpgpu.particlesVariable.material.uniforms.uMouseAspect.value = params.mouseAspect
    gpgpu.velocityVariable.material.uniforms.uMouseAspect.value = params.mouseAspect
    gpgpu.velocityVariable.material.uniforms.uSuckStrength.value = params.suckStrength
    gpgpu.velocityVariable.material.uniforms.uWindStrength.value = params.windStrength
    gpgpu.particlesVariable.material.uniforms.uMouseTrail.value = params.mouseTrail
    gpgpu.particlesVariable.material.uniforms.uDecayRate.value = params.respawnRate
    gpgpu.velocityVariable.material.uniforms.uDamping.value = params.damping
    gpgpu.velocityVariable.material.uniforms.uTurbulenceStrength.value = params.turbulenceStrength
    gpgpu.velocityVariable.material.uniforms.uTurbulenceFrequency.value = params.turbulenceFrequency
    gpgpu.velocityVariable.material.uniforms.uMorphStrength.value = params.morphEnabled ? params.morphStrength : 0
    controls.enableRotate = params.enableRotate
    controls.enableZoom = params.enableZoom
    controls.enablePan = params.enablePan
    controls.autoRotate = params.autoRotate
    controls.autoRotateSpeed = params.autoRotateSpeed
    bloomPass.strength = params.bloomStrength
    bloomPass.radius = params.bloomRadius
    bloomPass.threshold = params.bloomThreshold
    renderer.toneMapping = params.toneMapping
    renderer.toneMappingExposure = params.exposure
    trailFeedbackMaterial.uniforms.trailAmount.value = params.trailAmount / 100
    trailFeedbackMaterial.uniforms.blurAmount.value = params.trailBlurAmount
    trailFeedbackMaterial.uniforms.brightPersist.value = params.trailBrightPersist
    trailFeedbackMaterial.uniforms.blendMode.value = params.trailBlendMode
    const tw = Math.floor(sizes.width * sizes.pixelRatio * params.trailResolutionScale)
    const th = Math.floor(sizes.height * sizes.pixelRatio * params.trailResolutionScale)
    trailRenderTargetA.setSize(tw, th)
    trailRenderTargetB.setSize(tw, th)
    trailFeedbackMaterial.uniforms.texelSize.value.set(1.0 / tw, 1.0 / th)
    pane.refresh()
}

actionsFolder.addButton({ title: 'Ripristina default' }).on('click', () => {
    if(!confirm('Ripristinare tutti i parametri ai valori predefiniti?')) return
    Object.assign(params, defaultParams)
    localStorage.removeItem(STORAGE_KEY)
    localStorage.removeItem(FOLDERS_KEY)
    applyParams()
})

// --- Auto-save on any change ---
pane.on('change', () => { saveParams() })

// --- Folder state persistence ---
const allFolders = { presetFolder, particlesFolder, morphFolder, aspectFolder, flowFolder, mouseFolder, physicsFolder, cameraFolder, bloomFolder, hdrFolder, trailFolder, actionsFolder }
const saveFolderState = () => {
    const state = {}
    for(const [key, folder] of Object.entries(allFolders))
    {
        state[key] = folder.expanded
    }
    localStorage.setItem(FOLDERS_KEY, JSON.stringify(state))
}
for(const folder of Object.values(allFolders))
{
    folder.on('fold', () => { saveFolderState() })
}

// --- FPS ---
const fpsGraph = pane.addBlade({ view: 'fpsgraph', label: 'FPS', rows: 2 })

/**
 * Animate
 */
const clock = new THREE.Clock()
let previousTime = 0

const tick = () =>
{
    fpsGraph.begin()

    const elapsedTime = clock.getElapsedTime()
    const deltaTime = Math.min(elapsedTime - previousTime, 0.05)
    previousTime = elapsedTime

    controls.update()

    // Mouse world position
    raycaster.setFromCamera(mouse, camera)
    mousePlane.normal.copy(camera.getWorldDirection(tempWorldDir))
    if(raycaster.ray.intersectPlane(mousePlane, mouseIntersectPoint))
    {
        mouseWorld.copy(mouseIntersectPoint)
    }

    // Mouse velocity — skip when mouse just entered or re-entered (avoid huge delta)
    const mouseWasOut = previousMouseWorld.x > 9000.0
    const mouseIsIn = mouseWorld.x < 9000.0
    if(!mouseWasOut && mouseIsIn && deltaTime > 0)
    {
        mouseVelocity.subVectors(mouseWorld, previousMouseWorld).divideScalar(deltaTime)
        // Clamp velocity magnitude to avoid spikes
        const maxSpeed = 20.0
        const speed = mouseVelocity.length()
        if(speed > maxSpeed) mouseVelocity.multiplyScalar(maxSpeed / speed)
    }
    else
    {
        mouseVelocity.set(0, 0, 0)
        smoothedMouseVelocity.set(0, 0, 0)
    }
    smoothedMouseVelocity.lerp(mouseVelocity, Math.min(deltaTime * 3.0, 1.0))
    previousMouseWorld.copy(mouseWorld)

    // On mobile: 1 finger = suck only (no wind), 2 fingers = wind only (no suck)
    if(isMobile && isMouseDown && !isTouchWindMode)
    {
        smoothedMouseVelocity.set(0, 0, 0)
        mouseVelocity.set(0, 0, 0)
    }

    // Suck transition (smooth ramp up/down)
    const suckTarget = isMouseDown ? 1.0 : 0.0
    suckAmount += (suckTarget - suckAmount) * deltaTime * (isMouseDown ? 3.0 : 2.0)

    // GPGPU uniforms
    const pU = gpgpu.particlesVariable.material.uniforms
    const vU = gpgpu.velocityVariable.material.uniforms

    pU.uTime.value = elapsedTime
    pU.uDeltaTime.value = deltaTime
    pU.uMouse.value.copy(mouseWorld)
    pU.uSuckAmount.value = suckAmount

    vU.uTime.value = elapsedTime
    vU.uDeltaTime.value = deltaTime
    vU.uMouse.value.copy(mouseWorld)
    vU.uSuckAmount.value = suckAmount
    vU.uMouseVelocity.value.copy(smoothedMouseVelocity)

    // Morph animation
    if(params.morphEnabled)
    {
        const morphAmount = (Math.sin(elapsedTime * params.morphSpeed) + 1.0) * 0.5
        pU.uMorphAmount.value = morphAmount
        vU.uMorphAmount.value = morphAmount
        vU.uMorphStrength.value = params.morphStrength
    }
    else
    {
        pU.uMorphAmount.value = 0
        vU.uMorphAmount.value = 0
        vU.uMorphStrength.value = 0
    }

    gpgpu.computation.compute()
    particles.material.uniforms.uParticlesTexture.value = gpgpu.computation.getCurrentRenderTarget(gpgpu.particlesVariable).texture
    particles.material.uniforms.uTime.value = elapsedTime

    bloomPass.enabled = params.bloomEnabled

    if(params.trailEnabled)
    {
        // Render composer (scene + bloom) to internal buffer, not screen
        composer.renderToScreen = false
        composer.render()

        // Blend composer output with previous trail frame
        trailFeedbackMaterial.uniforms.currentFrame.value = composer.readBuffer.texture
        trailFeedbackMaterial.uniforms.previousFrame.value = trailRenderTargetB.texture

        // Write blended result to feedback buffer
        renderer.setRenderTarget(trailRenderTargetA)
        renderer.render(trailFeedbackScene, trailFeedbackCamera)

        // Output same blended result to screen
        renderer.setRenderTarget(null)
        renderer.render(trailFeedbackScene, trailFeedbackCamera)

        // Swap ping-pong buffers
        const temp = trailRenderTargetA
        trailRenderTargetA = trailRenderTargetB
        trailRenderTargetB = temp
    }
    else
    {
        composer.renderToScreen = true
        composer.render()
    }

    fpsGraph.end()
    window.requestAnimationFrame(tick)
}

tick()
