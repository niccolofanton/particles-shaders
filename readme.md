# GPGPU Flowfield Particles

Sistema di particelle GPU-accelerato con campi di flusso, morphing tra forme 3D e effetti di post-processing.

## Caratteristiche

- Simulazione GPGPU con calcolo posizioni e velocità su GPU
- Morphing tra forme geometriche (testo, sfera, cuore, spirale DNA, torusknot, ecc.)
- Campo di flusso basato su Simplex Noise 4D
- Interazione mouse: risucchio e vento
- Effetto trail con persistenza e blur gaussiano
- Bloom, profondità di campo e tone mapping HDR
- Preset configurabili con salvataggio su localStorage
- Supporto mobile con gesture touch

## Setup

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
```
