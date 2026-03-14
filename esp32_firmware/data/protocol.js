/**
 * =============================================================================
 * Protocol Handler - JSON Communication with ESP32
 * =============================================================================
 */

class Protocol {
    constructor() {
        this.ws = null;
        this.connected = false;
        this.reconnectAttempts = 0;
        this.maxReconnectAttempts = 10;
        this.reconnectDelay = 2000;
        this.listeners = {
            connect: [],
            disconnect: [],
            telemetry: [],
            error: []
        };
    }

    /**
     * Connect to WebSocket server
     * @param {string} host - Server host (default: window.location.host)
     */
    connect(host = null) {
        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
            console.log('[Protocol] Already connected');
            return;
        }

        // Default to current host or ESP32 AP IP
        // Extract hostname without port if present
        let wsHost = host || window.location.hostname || '192.168.4.1';
        const url = `ws://${wsHost}:81`;

        console.log(`[Protocol] Connecting to ${url}...`);

        try {
            this.ws = new WebSocket(url);

            this.ws.onopen = () => {
                console.log('[Protocol] Connected!');
                this.connected = true;
                this.reconnectAttempts = 0;
                this._emit('connect');
            };

            this.ws.onclose = (event) => {
                console.log('[Protocol] Disconnected:', event.reason || 'Connection closed');
                this.connected = false;
                this._emit('disconnect');
                this._attemptReconnect();
            };

            this.ws.onerror = (error) => {
                console.error('[Protocol] Error:', error);
                this._emit('error', error);
            };

            this.ws.onmessage = (event) => {
                this._handleMessage(event.data);
            };
        } catch (error) {
            console.error('[Protocol] Connection failed:', error);
            this._emit('error', error);
        }
    }

    /**
     * Disconnect from WebSocket server
     */
    disconnect() {
        if (this.ws) {
            this.ws.close();
            this.ws = null;
        }
        this.connected = false;
    }

    /**
     * Send GOTO command
     * @param {number} x - Target X position in meters
     * @param {number} y - Target Y position in meters
     * @param {number} speed - Speed in m/s (0.1 - 0.5)
     */
    sendGoto(x, y, speed = 0.3) {
        this._send({
            cmd: 'GOTO',
            target: { x: parseFloat(x), y: parseFloat(y) },
            speed: parseFloat(speed)
        });
    }

    /**
     * Send PATH command (multiple waypoints)
     * @param {Array} waypoints - Array of {x, y} objects
     * @param {number} speed - Speed in m/s
     */
    sendPath(waypoints, speed = 0.3) {
        this._send({
            cmd: 'PATH',
            waypoints: waypoints.map(wp => ({ x: parseFloat(wp.x), y: parseFloat(wp.y) })),
            speed: parseFloat(speed)
        });
    }

    /**
     * Send STOP command
     */
    sendStop() {
        this._send({ cmd: 'STOP' });
    }

    /**
     * Send emergency stop
     */
    sendEmergencyStop() {
        this._send({ cmd: 'ESTOP' });
    }

    /**
     * Send RESET command (reset pose to origin)
     */
    sendReset() {
        this._send({ cmd: 'RESET' });
    }

    /**
     * Set robot pose manually
     */
    sendSetPose(x, y, theta) {
        this._send({
            cmd: 'SET_POSE',
            x: parseFloat(x),
            y: parseFloat(y),
            theta: parseFloat(theta)
        });
    }

    /**
     * Send ping for latency testing
     */
    sendPing() {
        this._send({ cmd: 'PING' });
    }

    /**
     * Send raw command object (for calibration, etc.)
     */
    send(data) {
        return this._send(data);
    }

    /**
     * Register event listener
     */
    on(event, callback) {
        if (this.listeners[event]) {
            this.listeners[event].push(callback);
        }
    }

    /**
     * Remove event listener
     */
    off(event, callback) {
        if (this.listeners[event]) {
            this.listeners[event] = this.listeners[event].filter(cb => cb !== callback);
        }
    }

    // Private methods

    _send(data) {
        if (!this.connected || !this.ws) {
            console.warn('[Protocol] Not connected, cannot send:', data);
            return false;
        }

        const json = JSON.stringify(data);
        console.log('[Protocol] Sending:', json);
        this.ws.send(json);
        return true;
    }

    _handleMessage(data) {
        try {
            const msg = JSON.parse(data);

            // Handle different message types
            if (msg.type === 'CONNECTED') {
                console.log('[Protocol] Welcome message:', msg.firmware);
            } else if (msg.type === 'PONG') {
                const latency = Date.now() - msg.time;
                console.log(`[Protocol] Pong received, latency: ${latency}ms`);
            } else if (msg.status) {
                // Telemetry message
                this._emit('telemetry', msg);
            }
        } catch (error) {
            console.error('[Protocol] Failed to parse message:', error);
        }
    }

    _emit(event, data = null) {
        if (this.listeners[event]) {
            this.listeners[event].forEach(callback => callback(data));
        }
    }

    _attemptReconnect() {
        if (this.reconnectAttempts >= this.maxReconnectAttempts) {
            console.log('[Protocol] Max reconnect attempts reached');
            return;
        }

        this.reconnectAttempts++;
        console.log(`[Protocol] Reconnecting in ${this.reconnectDelay}ms (attempt ${this.reconnectAttempts}/${this.maxReconnectAttempts})...`);

        setTimeout(() => {
            this.connect();
        }, this.reconnectDelay);
    }
}

// Global protocol instance
const protocol = new Protocol();
