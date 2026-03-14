/*
 * Websocket protocol handler
 * talks to esp32 over json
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

    connect(host = null) {
        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
            console.log('already connected');
            return;
        }

        let wsHost = host || window.location.hostname || '192.168.4.1';
        const url = `ws://${wsHost}:81`;

        console.log(`connecting to ${url}...`);

        try {
            this.ws = new WebSocket(url);

            this.ws.onopen = () => {
                console.log('connected!');
                this.connected = true;
                this.reconnectAttempts = 0;
                this._emit('connect');
            };

            this.ws.onclose = (event) => {
                console.log('disconnected:', event.reason || 'closed');
                this.connected = false;
                this._emit('disconnect');
                this._attemptReconnect();
            };

            this.ws.onerror = (error) => {
                console.error('ws error:', error);
                this._emit('error', error);
            };

            this.ws.onmessage = (event) => {
                this._handleMessage(event.data);
            };
        } catch (error) {
            console.error('connection failed:', error);
            this._emit('error', error);
        }
    }

    disconnect() {
        if (this.ws) {
            this.ws.close();
            this.ws = null;
        }
        this.connected = false;
    }

    sendGoto(x, y, speed = 0.3) {
        this._send({
            cmd: 'GOTO',
            target: { x: parseFloat(x), y: parseFloat(y) },
            speed: parseFloat(speed)
        });
    }

    sendPath(waypoints, speed = 0.3) {
        this._send({
            cmd: 'PATH',
            waypoints: waypoints.map(wp => ({ x: parseFloat(wp.x), y: parseFloat(wp.y) })),
            speed: parseFloat(speed)
        });
    }

    sendStop() {
        this._send({ cmd: 'STOP' });
    }

    sendEmergencyStop() {
        this._send({ cmd: 'ESTOP' });
    }

    sendReset() {
        this._send({ cmd: 'RESET' });
    }

    sendSetPose(x, y, theta) {
        this._send({
            cmd: 'SET_POSE',
            x: parseFloat(x),
            y: parseFloat(y),
            theta: parseFloat(theta)
        });
    }

    sendPing() {
        this._send({ cmd: 'PING' });
    }

    // for calibration commands etc
    send(data) {
        return this._send(data);
    }

    on(event, callback) {
        if (this.listeners[event]) {
            this.listeners[event].push(callback);
        }
    }

    off(event, callback) {
        if (this.listeners[event]) {
            this.listeners[event] = this.listeners[event].filter(cb => cb !== callback);
        }
    }

    _send(data) {
        if (!this.connected || !this.ws) {
            console.warn('not connected, cant send:', data);
            return false;
        }

        const json = JSON.stringify(data);
        // console.log('sending:', json);
        this.ws.send(json);
        return true;
    }

    _handleMessage(data) {
        try {
            const msg = JSON.parse(data);

            if (msg.type === 'CONNECTED') {
                console.log('welcome:', msg.firmware);
            } else if (msg.type === 'PONG') {
                const latency = Date.now() - msg.time;
                console.log(`pong, latency: ${latency}ms`);
            } else if (msg.status) {
                this._emit('telemetry', msg);
            }
        } catch (error) {
            console.error('parse error:', error);
        }
    }

    _emit(event, data = null) {
        if (this.listeners[event]) {
            this.listeners[event].forEach(callback => callback(data));
        }
    }

    _attemptReconnect() {
        if (this.reconnectAttempts >= this.maxReconnectAttempts) {
            console.log('max reconnects reached');
            return;
        }

        this.reconnectAttempts++;
        console.log(`reconnecting in ${this.reconnectDelay}ms (${this.reconnectAttempts}/${this.maxReconnectAttempts})...`);

        setTimeout(() => {
            this.connect();
        }, this.reconnectDelay);
    }
}

const protocol = new Protocol();
