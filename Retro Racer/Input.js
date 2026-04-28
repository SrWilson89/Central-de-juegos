// Input.js
// =============================================================================
// MANEJO DE INPUTS DEL TECLADO
// Gestiona el estado de las teclas para acelerar, frenar y girar
// =============================================================================

const Input = (function () {
    'use strict';

    // Estado actual de las teclas
    const keys = {
        ArrowUp: false,     // Acelerar
        ArrowDown: false,   // Frenar
        ArrowLeft: false,   // Girar izquierda
        ArrowRight: false,  // Girar derecha
        KeyW: false,        // Acelerar (alternativo)
        KeyS: false,        // Frenar (alternativo)
        KeyA: false,        // Girar izquierda (alternativo)
        KeyD: false,        // Girar derecha (alternativo)
        Space: false,       // Freno de mano (opcional)
    };

    // Mapeo de teclas alternativas a las principales
    const keyAliases = {
        'KeyW': 'ArrowUp',
        'KeyS': 'ArrowDown',
        'KeyA': 'ArrowLeft',
        'KeyD': 'ArrowRight',
    };

    /**
     * Inicializa los listeners de teclado.
     * Debe llamarse una vez al iniciar el juego.
     */
    function init() {
        window.addEventListener('keydown', (e) => {
            // Prevenir scroll con flechas
            if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
                e.preventDefault();
            }

            const keyCode = e.code;

            if (keyCode in keys) {
                keys[keyCode] = true;
            }

            // Activar también la tecla principal si es un alias
            if (keyCode in keyAliases) {
                keys[keyAliases[keyCode]] = true;
            }
        });

        window.addEventListener('keyup', (e) => {
            const keyCode = e.code;

            if (keyCode in keys) {
                keys[keyCode] = false;
            }

            // Desactivar también la tecla principal si es un alias
            if (keyCode in keyAliases) {
                keys[keyAliases[keyCode]] = false;
            }
        });

        // También soportar eventos blur para resetear teclas
        window.addEventListener('blur', () => {
            for (const key in keys) {
                keys[key] = false;
            }
        });

        console.log('⌨️  Input handler inicializado');
    }

    /**
     * Devuelve true si se está presionando acelerar.
     */
    function isAccelerating() {
        return keys.ArrowUp || keys.KeyW;
    }

    /**
     * Devuelve true si se está presionando frenar.
     */
    function isBraking() {
        return keys.ArrowDown || keys.KeyS;
    }

    /**
     * Devuelve la dirección de giro: -1 (izquierda), 0 (centro), 1 (derecha).
     */
    function getSteering() {
        let steer = 0;
        if (keys.ArrowLeft || keys.KeyA) steer -= 1;
        if (keys.ArrowRight || keys.KeyD) steer += 1;
        return steer;
    }

    /**
     * Devuelve true si el freno de mano está activado.
     */
    function isHandbrake() {
        return keys.Space;
    }

    // API pública
    return {
        init,
        isAccelerating,
        isBraking,
        getSteering,
        isHandbrake,
    };
})();