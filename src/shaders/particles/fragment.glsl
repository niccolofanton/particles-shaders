uniform vec3 uColor;
uniform vec3 uColorShift;
uniform float uTime;
uniform float uOpacityVariance;
uniform float uColorVariance;
uniform float uFlashIntensity;
uniform float uDimIntensity;
uniform int uParticleShape;
uniform float uShapeSoftness;
varying float vLifetime;
varying float vRandom;
varying float vRandom2;

float hash(float n) { return fract(sin(n) * 43758.5453123); }

void main()
{
    vec2 p = gl_PointCoord - 0.5;
    float dist;

    if(uParticleShape == 0) {
        dist = length(p);
    } else if(uParticleShape == 1) {
        dist = max(abs(p.x), abs(p.y));
    } else if(uParticleShape == 2) {
        dist = abs(p.x) + abs(p.y);
    } else if(uParticleShape == 3) {
        float a = atan(p.y, p.x);
        float r = length(p);
        float star = cos(a * 4.0) * 0.3 + 0.7;
        dist = r / star;
    } else if(uParticleShape == 4) {
        float r = length(p);
        dist = abs(r - 0.3);
    } else {
        dist = length(p);
    }

    if(dist > 0.5)
        discard;

    // Soft edge
    float edgeStart = 0.5 - uShapeSoftness * 0.3;
    float alpha = 1.0 - smoothstep(edgeStart, 0.5, dist);

    // Opacity variance per particle based on lifetime and random seed
    float opacityNoise = sin(vRandom * 6.2831 + uTime * (0.5 + vRandom * 1.5)) * 0.5 + 0.5;
    alpha *= mix(1.0, opacityNoise, uOpacityVariance);

    // Fade in/out with lifetime
    float fadeIn = smoothstep(0.0, 0.1, vLifetime);
    float fadeOut = 1.0 - smoothstep(0.7, 1.0, vLifetime);
    alpha *= min(fadeIn, fadeOut);

    // Color shift over time — each particle shifts at its own phase
    float colorPhase = sin(vRandom * 6.2831 + uTime * 0.8 + vLifetime * 3.0) * 0.5 + 0.5;
    vec3 color = mix(uColor, uColorShift, colorPhase * uColorVariance);

    // 6 independent random seeds — use vRandom2 (pure Math.random from aSize attribute)
    // so flash/dim are fully decorrelated from color (which uses vRandom)
    float r1 = hash(vRandom2 * 127.1 + 1.0);
    float r2 = hash(vRandom2 * 269.5 + 2.0);
    float r3 = hash(vRandom2 * 419.7 + 3.0);
    float r4 = hash(vRandom * 631.2 + vRandom2 * 4.0);
    float r5 = hash(vRandom2 * 853.9 + 5.0);
    float r6 = hash(vRandom * 971.3 + vRandom2 * 6.0);

    // Flash: wide speed range, fully decorrelated phase and secondary oscillator
    float flashSpeed = 0.1 + r1 * 4.9;
    float flashOffset = r2 * 6.2831;
    float flashWave = sin(flashOffset + uTime * flashSpeed) * sin(r3 * 6.2831 + uTime * flashSpeed * (0.13 + r4 * 0.5));
    float flash = smoothstep(0.82, 1.0, flashWave);
    color += color * flash * uFlashIntensity;

    // Dim: particle fades to invisible randomly, then comes back
    float dimSpeed = 0.08 + r5 * 2.0;
    float dimOffset = r6 * 6.2831;
    float dimWave = sin(dimOffset + uTime * dimSpeed) * sin(r4 * 6.2831 + uTime * dimSpeed * (0.17 + r1 * 0.6));
    float dim = smoothstep(0.7, 1.0, dimWave);
    alpha *= mix(1.0, 0.0, dim * min(uDimIntensity, 1.0));

    gl_FragColor = vec4(color, alpha);
}
