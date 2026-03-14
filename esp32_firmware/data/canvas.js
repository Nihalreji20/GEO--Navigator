/**
 * =============================================================================
 * Canvas Renderer - 2D Visualization of Robot and Environment
 * =============================================================================
 */

class CanvasRenderer {
    constructor(canvasId) {
        this.canvas = document.getElementById(canvasId);
        this.ctx = this.canvas.getContext('2d');

        // View settings
        this.scale = 100;  // pixels per meter
        this.offsetX = 0;
        this.offsetY = 0;
        this.isDragging = false;
        this.dragStart = { x: 0, y: 0 };

        // Robot state
        this.robotPose = { x: 0, y: 0, theta: 0 };
        this.target = null;
        this.path = [];
        this.trail = [];
        this.maxTrailLength = 500;

        // Waypoints for path authoring
        this.waypoints = [];

        // Colors
        this.colors = {
            grid: 'rgba(99, 102, 241, 0.1)',
            gridMajor: 'rgba(99, 102, 241, 0.2)',
            axis: 'rgba(99, 102, 241, 0.4)',
            robot: '#6366f1',
            robotArrow: '#a855f7',
            trail: 'rgba(99, 102, 241, 0.3)',
            target: '#22c55e',
            waypoint: '#f59e0b',
            path: 'rgba(245, 158, 11, 0.5)'
        };

        // Setup
        this._setupCanvas();
        this._setupEvents();
        this._startRenderLoop();
    }

    // Convert world coordinates to canvas pixels
    worldToCanvas(worldX, worldY) {
        const centerX = this.canvas.width / 2 + this.offsetX;
        const centerY = this.canvas.height / 2 + this.offsetY;
        return {
            x: centerX + worldX * this.scale,
            y: centerY - worldY * this.scale  // Y is inverted
        };
    }

    // Convert canvas pixels to world coordinates
    canvasToWorld(canvasX, canvasY) {
        const centerX = this.canvas.width / 2 + this.offsetX;
        const centerY = this.canvas.height / 2 + this.offsetY;
        return {
            x: (canvasX - centerX) / this.scale,
            y: (centerY - canvasY) / this.scale
        };
    }

    // Update robot pose
    updateRobotPose(x, y, theta) {
        this.robotPose = { x, y, theta };

        // Add to trail
        this.trail.push({ x, y });
        if (this.trail.length > this.maxTrailLength) {
            this.trail.shift();
        }
    }

    // Set current target
    setTarget(x, y) {
        this.target = { x, y };
    }

    // Clear target
    clearTarget() {
        this.target = null;
    }

    // Add waypoint
    addWaypoint(x, y) {
        this.waypoints.push({ x, y });
    }

    // Clear waypoints
    clearWaypoints() {
        this.waypoints = [];
    }

    // Get current waypoints
    getWaypoints() {
        return [...this.waypoints];
    }

    // Clear trail
    clearTrail() {
        this.trail = [];
    }

    // Reset view to center on origin
    resetView() {
        this.offsetX = 0;
        this.offsetY = 0;
        this.scale = 100;
    }

    // Zoom in
    zoomIn() {
        this.scale *= 1.25;
        this.scale = Math.min(500, this.scale);
    }

    // Zoom out
    zoomOut() {
        this.scale *= 0.8;
        this.scale = Math.max(20, this.scale);
    }

    // Center view on robot
    centerOnRobot() {
        this.offsetX = -this.robotPose.x * this.scale;
        this.offsetY = this.robotPose.y * this.scale;
    }

    // Setup canvas sizing
    _setupCanvas() {
        const resize = () => {
            const rect = this.canvas.parentElement.getBoundingClientRect();
            this.canvas.width = rect.width;
            this.canvas.height = rect.height;
        };

        resize();
        window.addEventListener('resize', resize);
    }

    // Setup mouse/touch events
    _setupEvents() {
        // Zoom with scroll
        this.canvas.addEventListener('wheel', (e) => {
            e.preventDefault();
            const zoomFactor = e.deltaY > 0 ? 0.9 : 1.1;
            this.scale *= zoomFactor;
            this.scale = Math.max(20, Math.min(500, this.scale));
        });

        // Pan with drag
        this.canvas.addEventListener('mousedown', (e) => {
            if (e.button === 1 || e.shiftKey) {  // Middle click or shift+click
                this.isDragging = true;
                this.dragStart = { x: e.clientX - this.offsetX, y: e.clientY - this.offsetY };
                e.preventDefault();
            }
        });

        this.canvas.addEventListener('mousemove', (e) => {
            if (this.isDragging) {
                this.offsetX = e.clientX - this.dragStart.x;
                this.offsetY = e.clientY - this.dragStart.y;
            }

            // Update cursor coordinates display
            const rect = this.canvas.getBoundingClientRect();
            const world = this.canvasToWorld(e.clientX - rect.left, e.clientY - rect.top);
            const coordsEl = document.getElementById('cursorCoords');
            if (coordsEl) {
                coordsEl.textContent = `(${world.x.toFixed(2)}, ${world.y.toFixed(2)})`;
            }
        });

        this.canvas.addEventListener('mouseup', () => {
            this.isDragging = false;
        });

        this.canvas.addEventListener('mouseleave', () => {
            this.isDragging = false;
        });
    }

    // Main render loop
    _startRenderLoop() {
        const render = () => {
            this._render();
            requestAnimationFrame(render);
        };
        render();
    }

    // Render everything
    _render() {
        const ctx = this.ctx;
        const width = this.canvas.width;
        const height = this.canvas.height;

        // Clear canvas
        ctx.fillStyle = '#0a0a0f';
        ctx.fillRect(0, 0, width, height);

        // Draw grid
        this._drawGrid();

        // Draw trail
        this._drawTrail();

        // Draw waypoints and path
        this._drawWaypoints();

        // Draw target
        if (this.target) {
            this._drawTarget(this.target.x, this.target.y);
        }

        // Draw robot
        this._drawRobot();
    }

    _drawGrid() {
        const ctx = this.ctx;
        const width = this.canvas.width;
        const height = this.canvas.height;

        // Calculate grid spacing (adaptive based on zoom)
        let gridSpacing = 0.1;  // meters
        if (this.scale < 50) gridSpacing = 0.5;
        if (this.scale < 25) gridSpacing = 1.0;

        const gridPixels = gridSpacing * this.scale;

        // Get visible bounds in world coordinates
        const topLeft = this.canvasToWorld(0, 0);
        const bottomRight = this.canvasToWorld(width, height);

        // Draw vertical lines
        const startX = Math.floor(topLeft.x / gridSpacing) * gridSpacing;
        for (let x = startX; x <= bottomRight.x; x += gridSpacing) {
            const pos = this.worldToCanvas(x, 0);
            ctx.beginPath();
            ctx.moveTo(pos.x, 0);
            ctx.lineTo(pos.x, height);
            ctx.strokeStyle = Math.abs(x) < 0.001 ? this.colors.axis :
                (Math.abs(x % 1) < 0.001 ? this.colors.gridMajor : this.colors.grid);
            ctx.lineWidth = Math.abs(x) < 0.001 ? 2 : 1;
            ctx.stroke();
        }

        // Draw horizontal lines
        const startY = Math.floor(bottomRight.y / gridSpacing) * gridSpacing;
        for (let y = startY; y <= topLeft.y; y += gridSpacing) {
            const pos = this.worldToCanvas(0, y);
            ctx.beginPath();
            ctx.moveTo(0, pos.y);
            ctx.lineTo(width, pos.y);
            ctx.strokeStyle = Math.abs(y) < 0.001 ? this.colors.axis :
                (Math.abs(y % 1) < 0.001 ? this.colors.gridMajor : this.colors.grid);
            ctx.lineWidth = Math.abs(y) < 0.001 ? 2 : 1;
            ctx.stroke();
        }

        // Draw origin marker
        const origin = this.worldToCanvas(0, 0);
        ctx.beginPath();
        ctx.arc(origin.x, origin.y, 5, 0, Math.PI * 2);
        ctx.fillStyle = this.colors.axis;
        ctx.fill();
    }

    _drawTrail() {
        if (this.trail.length < 2) return;

        const ctx = this.ctx;
        ctx.beginPath();

        const start = this.worldToCanvas(this.trail[0].x, this.trail[0].y);
        ctx.moveTo(start.x, start.y);

        for (let i = 1; i < this.trail.length; i++) {
            const pos = this.worldToCanvas(this.trail[i].x, this.trail[i].y);
            ctx.lineTo(pos.x, pos.y);
        }

        ctx.strokeStyle = this.colors.trail;
        ctx.lineWidth = 2;
        ctx.stroke();
    }

    _drawWaypoints() {
        const ctx = this.ctx;

        if (this.waypoints.length === 0) return;

        // Draw path lines
        if (this.waypoints.length > 1) {
            ctx.beginPath();
            const start = this.worldToCanvas(this.waypoints[0].x, this.waypoints[0].y);
            ctx.moveTo(start.x, start.y);

            for (let i = 1; i < this.waypoints.length; i++) {
                const pos = this.worldToCanvas(this.waypoints[i].x, this.waypoints[i].y);
                ctx.lineTo(pos.x, pos.y);
            }

            ctx.strokeStyle = this.colors.path;
            ctx.lineWidth = 2;
            ctx.setLineDash([5, 5]);
            ctx.stroke();
            ctx.setLineDash([]);
        }

        // Draw waypoint markers
        this.waypoints.forEach((wp, index) => {
            const pos = this.worldToCanvas(wp.x, wp.y);

            // Outer ring
            ctx.beginPath();
            ctx.arc(pos.x, pos.y, 10, 0, Math.PI * 2);
            ctx.strokeStyle = this.colors.waypoint;
            ctx.lineWidth = 2;
            ctx.stroke();

            // Inner dot
            ctx.beginPath();
            ctx.arc(pos.x, pos.y, 4, 0, Math.PI * 2);
            ctx.fillStyle = this.colors.waypoint;
            ctx.fill();

            // Number label
            ctx.fillStyle = this.colors.waypoint;
            ctx.font = '12px Inter';
            ctx.textAlign = 'center';
            ctx.fillText(String(index + 1), pos.x, pos.y - 16);
        });
    }

    _drawTarget(x, y) {
        const ctx = this.ctx;
        const pos = this.worldToCanvas(x, y);

        // Animated target marker
        const time = Date.now() / 1000;
        const pulse = 0.5 + 0.5 * Math.sin(time * 4);

        // Outer ring (pulsing)
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, 12 + pulse * 4, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(34, 197, 94, ${0.3 + pulse * 0.3})`;
        ctx.lineWidth = 2;
        ctx.stroke();

        // Cross marker
        ctx.beginPath();
        ctx.moveTo(pos.x - 8, pos.y);
        ctx.lineTo(pos.x + 8, pos.y);
        ctx.moveTo(pos.x, pos.y - 8);
        ctx.lineTo(pos.x, pos.y + 8);
        ctx.strokeStyle = this.colors.target;
        ctx.lineWidth = 2;
        ctx.stroke();
    }

    _drawRobot() {
        const ctx = this.ctx;
        const pos = this.worldToCanvas(this.robotPose.x, this.robotPose.y);

        // Canvas Y is inverted, so we need to flip the angle display
        // Robot theta=90° (facing +Y) should point UP on canvas
        // In canvas coords (Y down), that means rotating by -theta
        const angle = -this.robotPose.theta;

        const robotRadius = 15;

        ctx.save();
        ctx.translate(pos.x, pos.y);
        ctx.rotate(angle);

        // Robot body (circle)
        ctx.beginPath();
        ctx.arc(0, 0, robotRadius, 0, Math.PI * 2);
        ctx.fillStyle = this.colors.robot;
        ctx.fill();

        // Direction arrow
        ctx.beginPath();
        ctx.moveTo(robotRadius * 0.8, 0);
        ctx.lineTo(robotRadius * 0.2, -robotRadius * 0.4);
        ctx.lineTo(robotRadius * 0.2, robotRadius * 0.4);
        ctx.closePath();
        ctx.fillStyle = this.colors.robotArrow;
        ctx.fill();

        // Wheel indicators
        ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
        ctx.fillRect(-robotRadius * 0.3, -robotRadius - 3, robotRadius * 0.6, 4);
        ctx.fillRect(-robotRadius * 0.3, robotRadius - 1, robotRadius * 0.6, 4);

        ctx.restore();

        // Coordinate label
        ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
        ctx.font = '10px Inter';
        ctx.textAlign = 'center';
        ctx.fillText(
            `(${this.robotPose.x.toFixed(2)}, ${this.robotPose.y.toFixed(2)})`,
            pos.x,
            pos.y + robotRadius + 16
        );
    }
}

// Global canvas renderer instance
let canvasRenderer = null;
