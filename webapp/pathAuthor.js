/*
 * Path author - generates shapes and paths from clicks
 * click mode adds single points, shape modes generate full paths
 */

class PathAuthor {
    constructor(canvasRenderer) {
        this.renderer = canvasRenderer;
        this.mode = 'click';
        this.shapeSize = 0.5;  // meters

        this._setupClickHandler();
    }

    setMode(mode) {
        this.mode = mode;
        console.log('mode:', mode);

        // update button states
        document.querySelectorAll('.tool-btn').forEach(btn => btn.classList.remove('active'));
        const btnId = {
            'click': 'btnClickMode',
            'square': 'btnDrawSquare',
            'circle': 'btnDrawCircle',
            'triangle': 'btnDrawTriangle'
        }[mode];
        if (btnId) {
            document.getElementById(btnId)?.classList.add('active');
        }
    }

    setShapeSize(size) {
        this.shapeSize = parseFloat(size);
    }

    clearPath() {
        this.renderer.clearWaypoints();
    }

    getPath() {
        return this.renderer.getWaypoints();
    }

    // square centered at click position
    generateSquare(centerX, centerY, size) {
        const half = size / 2;
        return [
            { x: centerX - half, y: centerY + half },  // top-left
            { x: centerX + half, y: centerY + half },  // top-right
            { x: centerX + half, y: centerY - half },  // bottom-right
            { x: centerX - half, y: centerY - half },  // bottom-left
            { x: centerX - half, y: centerY + half }   // back to start
        ];
    }

    generateCircle(centerX, centerY, radius, segments = 16) {
        const waypoints = [];
        for (let i = 0; i <= segments; i++) {
            const angle = (i / segments) * Math.PI * 2;
            waypoints.push({
                x: centerX + radius * Math.cos(angle),
                y: centerY + radius * Math.sin(angle)
            });
        }
        return waypoints;
    }

    generateTriangle(centerX, centerY, size) {
        const radius = size / Math.sqrt(3);
        const waypoints = [];
        for (let i = 0; i <= 3; i++) {
            const angle = (i / 3) * Math.PI * 2 + Math.PI / 2;  // start at top
            waypoints.push({
                x: centerX + radius * Math.cos(angle),
                y: centerY + radius * Math.sin(angle)
            });
        }
        return waypoints;
    }

    // maybe add other shapes later?
    generatePolygon(centerX, centerY, radius, sides) {
        const waypoints = [];
        for (let i = 0; i <= sides; i++) {
            const angle = (i / sides) * Math.PI * 2 - Math.PI / 2;
            waypoints.push({
                x: centerX + radius * Math.cos(angle),
                y: centerY + radius * Math.sin(angle)
            });
        }
        return waypoints;
    }

    _setupClickHandler() {
        const canvas = this.renderer.canvas;

        canvas.addEventListener('click', (e) => {
            if (this.renderer.isDragging) return;
            if (e.shiftKey) return;  // panning

            const rect = canvas.getBoundingClientRect();
            const world = this.renderer.canvasToWorld(
                e.clientX - rect.left,
                e.clientY - rect.top
            );

            switch (this.mode) {
                case 'click':
                    this.renderer.addWaypoint(world.x, world.y);
                    break;

                case 'square':
                    this.clearPath();
                    const sq = this.generateSquare(world.x, world.y, this.shapeSize);
                    sq.forEach(wp => this.renderer.addWaypoint(wp.x, wp.y));
                    break;

                case 'circle':
                    this.clearPath();
                    const circ = this.generateCircle(world.x, world.y, this.shapeSize / 2);
                    circ.forEach(wp => this.renderer.addWaypoint(wp.x, wp.y));
                    break;

                case 'triangle':
                    this.clearPath();
                    const tri = this.generateTriangle(world.x, world.y, this.shapeSize);
                    tri.forEach(wp => this.renderer.addWaypoint(wp.x, wp.y));
                    break;
            }
        });
    }
}

let pathAuthor = null;
