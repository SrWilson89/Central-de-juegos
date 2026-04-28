// TrackData.js
// =============================================================================
// DEFINICIÓN DE LA PISTA (Estructura JSON-compatible)
// Cada segmento define: curve (curvatura), height (elevación), color (banda)
// =============================================================================

const TrackData = (function () {
    'use strict';

    /**
     * Genera la pista completa como un objeto JSON-compatible.
     * 
     * Estructura:
     * {
     *   roadWidth: number,       // Ancho de la carretera en unidades del mundo
     *   segmentLength: number,   // Longitud de cada segmento en unidades
     *   totalSegments: number,   // Número total de segmentos
     *   segments: Array<{
     *     curve: number,         // Curvatura (-3 a 3): negativo = izquierda, positivo = derecha
     *     height: number,        // Elevación para efecto de colinas (acumulativo)
     *     color: string          // Color de la banda del suelo (hex)
     *   }>
     * }
     */
    function generateTrack() {
        const TOTAL_SEGMENTS = 500;
        const SEGMENT_LENGTH = 200; // unidades del mundo por segmento
        const ROAD_WIDTH = 2200; // ancho total de la carretera

        const segments = [];

        // Colores de bandas alternantes para el efecto clásico de carretera
        const bandColors = [
            '#3a3a3a', '#444444', '#3e3e3e', '#484848',
            '#3c3c3c', '#424242', '#3a3a3a', '#464646'
        ];

        // Definición de "bloques" de la pista: cada bloque tiene un tipo de curvatura y duración
        // Esto crea una pista variada con rectas, curvas suaves y cerradas, y colinas
        const trackBlueprint = [
            { type: 'straight', length: 40, curveRange: [0, 0], heightPattern: 'flat' },
            { type: 'gentle_right', length: 60, curveRange: [0.2, 0.8], heightPattern: 'flat' },
            { type: 'straight', length: 30, curveRange: [0, 0], heightPattern: 'uphill' },
            { type: 'sharp_left', length: 40, curveRange: [-2.5, -1.5], heightPattern: 'crest' },
            { type: 'straight', length: 50, curveRange: [0, 0], heightPattern: 'downhill' },
            { type: 'gentle_left', length: 55, curveRange: [-0.9, -0.2], heightPattern: 'valley' },
            { type: 's_curve', length: 70, curveRange: [-1.8, 1.8], heightPattern: 'rolling' },
            { type: 'straight', length: 45, curveRange: [0, 0], heightPattern: 'flat' },
            { type: 'sharp_right', length: 35, curveRange: [1.5, 2.8], heightPattern: 'uphill' },
            { type: 'gentle_right', length: 40, curveRange: [0.3, 1.0], heightPattern: 'crest' },
            { type: 'straight', length: 35, curveRange: [0, 0], heightPattern: 'downhill' },
        ];

        let segmentIndex = 0;
        let currentHeight = 0;
        let heightVelocity = 0;

        for (const block of trackBlueprint) {
            const blockSegments = Math.min(block.length, TOTAL_SEGMENTS - segmentIndex);
            if (blockSegments <= 0) break;

            // Determinar si es una curva en S (usa interpolación sinusoidal)
            const isSCurve = block.type === 's_curve';
            const isSharp = block.type.startsWith('sharp');

            for (let i = 0; i < blockSegments; i++) {
                let curve;

                if (isSCurve) {
                    // Curva S: oscilación sinusoidal entre los extremos
                    const t = i / blockSegments;
                    const amplitude = (block.curveRange[1] - block.curveRange[0]) / 2;
                    const mid = (block.curveRange[0] + block.curveRange[1]) / 2;
                    curve = mid + amplitude * Math.sin(t * Math.PI * 2 - Math.PI / 2);
                } else if (isSharp) {
                    // Curva cerrada: mantiene curvatura alta con ligera variación
                    const t = i / blockSegments;
                    const base = block.curveRange[0] + (block.curveRange[1] - block.curveRange[0]) * t;
                    curve = base + (Math.random() - 0.5) * 0.3;
                } else if (block.type === 'straight') {
                    // Recta: curvatura cercana a cero con micro-variaciones
                    curve = (Math.random() - 0.5) * 0.15;
                } else {
                    // Curva suave: transición lineal con pequeñas variaciones
                    const t = i / blockSegments;
                    const base = block.curveRange[0] + (block.curveRange[1] - block.curveRange[0]) * t;
                    curve = base + (Math.random() - 0.5) * 0.25;
                }

                // Limitar curvatura al rango permitido
                curve = Math.max(-3, Math.min(3, curve));

                // Calcular altura según el patrón
                switch (block.heightPattern) {
                    case 'uphill':
                        heightVelocity += 0.04;
                        break;
                    case 'downhill':
                        heightVelocity -= 0.04;
                        break;
                    case 'crest':
                        if (i < blockSegments / 2) heightVelocity += 0.06;
                        else heightVelocity -= 0.06;
                        break;
                    case 'valley':
                        if (i < blockSegments / 2) heightVelocity -= 0.06;
                        else heightVelocity += 0.06;
                        break;
                    case 'rolling':
                        heightVelocity += Math.sin(i / 8) * 0.08;
                        break;
                    case 'flat':
                    default:
                        heightVelocity += (0 - heightVelocity) * 0.1; // Volver suavemente a 0
                        break;
                }

                // Limitar velocidad de altura
                heightVelocity = Math.max(-0.5, Math.min(0.5, heightVelocity));
                currentHeight += heightVelocity;
                // Limitar altura total
                currentHeight = Math.max(-15, Math.min(15, currentHeight));

                // Seleccionar color de banda (alterna cada 3-4 segmentos)
                const colorIndex = Math.floor(segmentIndex / 3) % bandColors.length;

                segments.push({
                    curve: parseFloat(curve.toFixed(3)),
                    height: parseFloat(currentHeight.toFixed(3)),
                    color: bandColors[colorIndex]
                });

                segmentIndex++;
                if (segmentIndex >= TOTAL_SEGMENTS) break;
            }

            if (segmentIndex >= TOTAL_SEGMENTS) break;
        }

        // Rellenar segmentos restantes si es necesario
        while (segments.length < TOTAL_SEGMENTS) {
            const colorIndex = Math.floor(segments.length / 3) % bandColors.length;
            segments.push({
                curve: parseFloat(((Math.random() - 0.5) * 0.3).toFixed(3)),
                height: parseFloat((currentHeight + (Math.random() - 0.5) * 0.5).toFixed(3)),
                color: bandColors[colorIndex]
            });
        }

        return {
            roadWidth: ROAD_WIDTH,
            segmentLength: SEGMENT_LENGTH,
            totalSegments: segments.length,
            segments: segments
        };
    }

    // Exponer la pista generada
    const track = generateTrack();

    // También se puede acceder a la versión JSON pura:
    // JSON.stringify(track, null, 2)

    console.log('🏁 Pista generada:', track.totalSegments, 'segmentos');
    console.log('   Ancho de carretera:', track.roadWidth, 'unidades');
    console.log('   Longitud total:', track.totalSegments * track.segmentLength, 'unidades');

    return track;
})();

// Exportar para uso en otros scripts (variable global)
if (typeof module !== 'undefined' && module.exports) {
    module.exports = TrackData;
}