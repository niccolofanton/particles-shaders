uniform vec2 uResolution;
uniform float uSize;
uniform float uSizeVariance;
uniform sampler2D uParticlesTexture;
uniform float uTime;

attribute vec2 aParticlesUv;
attribute float aSize;

varying float vLifetime;
varying float vRandom;
varying float vRandom2;

void main()
{
    vec4 particle = texture(uParticlesTexture, aParticlesUv);

    // Varyings — compute first, used below
    vLifetime = particle.a;
    vRandom = fract(sin(dot(aParticlesUv, vec2(12.9898, 78.233))) * 43758.5453);
    vRandom2 = aSize;

    // Final position
    vec4 modelPosition = modelMatrix * vec4(particle.xyz, 1.0);
    vec4 viewPosition = viewMatrix * modelPosition;
    vec4 projectedPosition = projectionMatrix * viewPosition;
    gl_Position = projectedPosition;

    // Point size
    float sizeIn = smoothstep(0.0, 0.1, particle.a);
    float sizeOut = 1.0 - smoothstep(0.7, 1.0, particle.a);
    float size = min(sizeIn, sizeOut);

    // Animated size variance per particle
    float sizeNoise = sin(vRandom * 27.3 + uTime * (0.8 + vRandom * 1.2)) * 0.5 + 0.5;
    float sizeScale = mix(1.0, 0.3 + sizeNoise * 1.4, uSizeVariance);

    gl_PointSize = size * aSize * uSize * sizeScale * uResolution.y;
    gl_PointSize *= (1.0 / - viewPosition.z);
}
