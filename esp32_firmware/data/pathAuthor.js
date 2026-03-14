/**
 * =============================================================================
 * Path Author - Shape Placement and Waypoint Management
 * Shapes are placed from anchor point (corner/vertex), not center
 * =============================================================================
 */

class PathAuthor {
    constructor(canvasRenderer) {
        this.canvas = canvasRenderer;
        this.mode = 'click';  // 'click', 'square', 'circle', 'triangle'
        this.shapeSize = 0.3; // meters
        this.waypoints = [];

        this._setupCanvasClick();
    }

    // Set tool mode
    setMode(mode) {
        this.mode = mode;
        console.log(`[PathAuthor] Mode: ${mode}`);

        // Update UI to show active tool
        document.querySelectorAll('.tool-btn').forEach(btn => btn.classList.remove('active'));
        const btnId = {
            'click': 'btnClickMode',
            'square': 'btnDrawSquare',
            'circle': 'btnDrawCircle',
            'triangle': 'btnDrawTriangle'
        }[mode];
        if (btnId) document.getElementById(btnId)?.classList.add('active');
    }

    // Set shape size (meters)
    setShapeSize(size) {
        this.shapeSize = parseFloat(size) || 0.3;
        console.log(`[PathAuthor] Shape size: ${this.shapeSize}m`);
    }

    // Setup canvas click handler
    _setupCanvasClick() {
        const canvas = this.canvas.canvas;

        canvas.addEventListener('click', (e) => {
            // Ignore if dragging
            if (this.canvas.isDragging) return;

            // Get world coordinates
            const rect = canvas.getBoundingClientRect();
            const world = this.canvas.canvasToWorld(e.clientX - rect.left, e.clientY - rect.top);

            this._handleClick(world.x, world.y);
        });
    }

    // Handle canvas click based on current mode
    _handleClick(x, y) {
        switch (this.mode) {
            case 'click':
                this._addWaypoint(x, y);
                break;
            case 'square':
                this._placeSquare(x, y);
                break;
            case 'circle':
                this._placeCircle(x, y);
                break;
            case 'triangle':
                this._placeTriangle(x, y);
                break;
        }
    }

    // Add single waypoint
    _addWaypoint(x, y) {
        this.waypoints.push({ x, y });
        this.canvas.addWaypoint(x, y);
        console.log(`[PathAuthor] Waypoint added: (${x.toFixed(2)}, ${y.toFixed(2)})`);
    }

    // Place square from top-left corner (anchor point)
    _placeSquare(anchorX, anchorY) {
        const size = this.shapeSize;

        // Square: anchor is top-left, going clockwise
        // Order: anchor → right → bottom-right → bottom-left → back to anchor
        const points = [
            { x: anchorX, y: anchorY },                    // Top-left (anchor)
            { x: anchorX + size, y: anchorY },             // Top-right
            { x: anchorX + size, y: anchorY - size },      // Bottom-right
            { x: anchorX, y: anchorY - size },             // Bottom-left
            { x: anchorX, y: anchorY }                     // Return to start
        ];

        this._addShapePoints(points);
        console.log(`[PathAuthor] Square placed at (${anchorX.toFixed(2)}, ${anchorY.toFixed(2)}), size=${size}m`);
    }

    // Place circle from a point on the circumference
    _placeCircle(anchorX, anchorY) {
        const radius = this.shapeSize / 2;
        const numPoints = 8;  // Fewer points = less crowded waypoints
        const points = [];

        // Anchor is at the "right" edge of circle, center is to the left
        const centerX = anchorX - radius;
        const centerY = anchorY;

        for (let i = 0; i <= numPoints; i++) {
            const angle = (i / numPoints) * 2 * Math.PI;
            points.push({
                x: centerX + radius * Math.cos(angle),
                y: centerY + radius * Math.sin(angle)
            });
        }

        this._addShapePoints(points);
        console.log(`[PathAuthor] Circle placed, center at (${centerX.toFixed(2)}, ${centerY.toFixed(2)}), r=${radius.toFixed(2)}m`);
    }

    // Place equilateral triangle from one vertex
    _placeTriangle(anchorX, anchorY) {
        const side = this.shapeSize;
        const height = side * Math.sqrt(3) / 2;

        // Anchor is top vertex, triangle points down
        const points = [
            { x: anchorX, y: anchorY },                           // Top vertex (anchor)
            { x: anchorX + side / 2, y: anchorY - height },       // Bottom right
            { x: anchorX - side / 2, y: anchorY - height },       // Bottom left
            { x: anchorX, y: anchorY }                            // Return to start
        ];

        this._addShapePoints(points);
        console.log(`[PathAuthor] Triangle placed at (${anchorX.toFixed(2)}, ${anchorY.toFixed(2)}), side=${side}m`);
    }

    // Add points from shape to waypoints
    _addShapePoints(points) {
        points.forEach(p => {
            this.waypoints.push({ x: p.x, y: p.y });
            this.canvas.addWaypoint(p.x, p.y);
        });
    }

    // Generate shape at specific coordinates (for manual input)
    generateShape(shape, anchorX, anchorY, size) {
        this.shapeSize = size;

        switch (shape) {
            case 'square':
                this._placeSquare(anchorX, anchorY);
                break;
            case 'circle':
                this._placeCircle(anchorX, anchorY);
                break;
            case 'triangle':
                this._placeTriangle(anchorX, anchorY);
                break;
        }
    }

    // Get current path
    getPath() {
        return this.waypoints.map(wp => ({ x: wp.x, y: wp.y, speed: 0.3 }));
    }

    // Clear all waypoints
    clearPath() {
        this.waypoints = [];
        this.canvas.clearWaypoints();
        console.log('[PathAuthor] Path cleared');
    }
}

// Global pathAuthor instance
let pathAuthor = null;
