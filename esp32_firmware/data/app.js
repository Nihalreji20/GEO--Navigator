/**
 * =============================================================================
 * Main Application - Geometric Navigator Control Interface
 * =============================================================================
 */

// Wait for DOM to load
document.addEventListener('DOMContentLoaded', () => {
    console.log('[App] Initializing Geometric Navigator...');

    // Initialize canvas renderer
    canvasRenderer = new CanvasRenderer('navigatorCanvas');

    // Initialize path author
    pathAuthor = new PathAuthor(canvasRenderer);

    // Setup UI event handlers
    setupConnectionHandlers();
    setupNavigationControls();
    setupToolButtons();
    setupQuickActions();
    setupZoomControls();
    setupCalibrationControls();

    // Connect to robot
    protocol.connect();

    console.log('[App] Initialization complete');
});

// =============================================================================
// Connection Handlers
// =============================================================================

function setupConnectionHandlers() {
    const indicator = document.getElementById('connectionIndicator');
    const indicatorText = indicator.querySelector('.indicator-text');

    protocol.on('connect', () => {
        indicator.classList.add('connected');
        indicatorText.textContent = 'Connected';
        showToast('Connected to robot', 'success');
    });

    protocol.on('disconnect', () => {
        indicator.classList.remove('connected');
        indicatorText.textContent = 'Disconnected';
        showToast('Connection lost', 'error');
    });

    protocol.on('telemetry', (data) => {
        updateTelemetryDisplay(data);
    });

    protocol.on('error', (error) => {
        showToast('Connection error', 'error');
    });
}

function updateTelemetryDisplay(data) {
    // Update robot pose on canvas
    if (data.pose) {
        canvasRenderer.updateRobotPose(data.pose.x, data.pose.y, data.pose.theta);
    }

    // Update target if navigating
    if (data.target) {
        canvasRenderer.setTarget(data.target.x, data.target.y);
    } else if (data.status === 'IDLE') {
        canvasRenderer.clearTarget();
    }

    // Update status display
    const stateEl = document.getElementById('robotState');
    if (stateEl && data.status) {
        stateEl.textContent = data.status;
        stateEl.className = 'status-value state-badge ' + data.status.toLowerCase();
    }

    // Update position display
    if (data.pose) {
        const posXEl = document.getElementById('posX');
        const posYEl = document.getElementById('posY');
        const headingEl = document.getElementById('heading');

        if (posXEl) posXEl.textContent = `${data.pose.x.toFixed(3)} m`;
        if (posYEl) posYEl.textContent = `${data.pose.y.toFixed(3)} m`;
        if (headingEl) headingEl.textContent = `${(data.pose.theta * 180 / Math.PI).toFixed(1)}°`;
    }

    // Update battery display
    if (data.battery) {
        const batteryBar = document.getElementById('batteryBar');
        const batteryText = document.getElementById('batteryText');

        // Calculate percentage (assuming 3S LiPo: 9.9V min, 12.6V max)
        const minV = 9.9, maxV = 12.6;
        const percentage = Math.max(0, Math.min(100, (data.battery - minV) / (maxV - minV) * 100));

        if (batteryBar) {
            batteryBar.style.setProperty('--battery-level', `${percentage}%`);

            // Change color based on level
            if (percentage < 20) {
                batteryBar.style.setProperty('--battery-color', 'var(--danger)');
            } else if (percentage < 40) {
                batteryBar.style.setProperty('--battery-color', 'var(--warning)');
            } else {
                batteryBar.style.setProperty('--battery-color', 'var(--success)');
            }
        }

        if (batteryText) batteryText.textContent = `${data.battery.toFixed(1)}V`;
    }

    // Update calibration display (encoder counts and gyro)
    if (data.encoders) {
        const leftEncEl = document.getElementById('leftEncoder');
        const rightEncEl = document.getElementById('rightEncoder');
        if (leftEncEl) leftEncEl.textContent = data.encoders.left;
        if (rightEncEl) rightEncEl.textContent = data.encoders.right;
    }

    if (data.heading !== undefined) {
        const gyroHeadingEl = document.getElementById('gyroHeading');
        if (gyroHeadingEl) gyroHeadingEl.textContent = `${data.heading.toFixed(1)}°`;
    }
}

// =============================================================================
// Navigation Controls
// =============================================================================

function setupNavigationControls() {
    const btnGoto = document.getElementById('btnGoto');
    const btnStop = document.getElementById('btnStop');
    const targetXInput = document.getElementById('targetX');
    const targetYInput = document.getElementById('targetY');
    const speedSlider = document.getElementById('speedSlider');
    const speedValue = document.getElementById('speedValue');

    // Go To button
    btnGoto.addEventListener('click', () => {
        const x = parseFloat(targetXInput.value) || 0;
        const y = parseFloat(targetYInput.value) || 0;
        const speed = parseFloat(speedSlider.value) || 0.3;

        protocol.sendGoto(x, y, speed);
        canvasRenderer.setTarget(x, y);
        showToast(`Navigating to (${x.toFixed(1)}, ${y.toFixed(1)})`, 'info');
    });

    // Stop button
    btnStop.addEventListener('click', () => {
        protocol.sendStop();
        canvasRenderer.clearTarget();
        showToast('Stop command sent', 'info');
    });

    // Speed slider
    speedSlider.addEventListener('input', () => {
        speedValue.textContent = `${parseFloat(speedSlider.value).toFixed(2)} m/s`;
    });

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            protocol.sendStop();
            showToast('Stop (ESC)', 'info');
        }
        if (e.key === ' ' && e.ctrlKey) {
            protocol.sendEmergencyStop();
            showToast('EMERGENCY STOP', 'error');
        }
    });
}

// =============================================================================
// Tool Buttons
// =============================================================================

function setupToolButtons() {
    const btnDrawSquare = document.getElementById('btnDrawSquare');
    const btnDrawCircle = document.getElementById('btnDrawCircle');
    const btnDrawTriangle = document.getElementById('btnDrawTriangle');
    const btnClickMode = document.getElementById('btnClickMode');
    const btnClearPath = document.getElementById('btnClearPath');
    const btnExecutePath = document.getElementById('btnExecutePath');
    const shapeSizeInput = document.getElementById('shapeSize');
    const speedSlider = document.getElementById('speedSlider');

    // Shape tool buttons
    btnDrawSquare.addEventListener('click', () => pathAuthor.setMode('square'));
    btnDrawCircle.addEventListener('click', () => pathAuthor.setMode('circle'));
    btnDrawTriangle.addEventListener('click', () => pathAuthor.setMode('triangle'));
    btnClickMode.addEventListener('click', () => pathAuthor.setMode('click'));

    // Shape size input
    shapeSizeInput.addEventListener('input', () => {
        pathAuthor.setShapeSize(shapeSizeInput.value);
    });

    // Place shape manually at specified coordinates
    const btnPlaceShape = document.getElementById('btnPlaceShape');
    const shapeAnchorX = document.getElementById('shapeAnchorX');
    const shapeAnchorY = document.getElementById('shapeAnchorY');

    btnPlaceShape.addEventListener('click', () => {
        const x = parseFloat(shapeAnchorX.value) || 0;
        const y = parseFloat(shapeAnchorY.value) || 0;
        const size = parseFloat(shapeSizeInput.value) || 0.5;
        const shape = pathAuthor.mode;

        if (shape === 'click') {
            showToast('Select a shape first (Square, Circle, or Triangle)', 'error');
            return;
        }

        pathAuthor.generateShape(shape, x, y, size);
        showToast(`${shape} placed at (${x.toFixed(1)}, ${y.toFixed(1)})`, 'success');
    });

    // Clear path
    btnClearPath.addEventListener('click', () => {
        pathAuthor.clearPath();
        showToast('Path cleared', 'info');
    });

    // Execute path
    btnExecutePath.addEventListener('click', () => {
        const waypoints = pathAuthor.getPath();
        if (waypoints.length === 0) {
            showToast('No waypoints to execute', 'error');
            return;
        }

        const speed = parseFloat(speedSlider.value) || 0.3;
        protocol.sendPath(waypoints, speed);
        showToast(`Executing path with ${waypoints.length} waypoints`, 'success');
    });
}

// =============================================================================
// Quick Actions
// =============================================================================

function setupQuickActions() {
    const btnReset = document.getElementById('btnReset');
    const btnHome = document.getElementById('btnHome');

    // Reset origin
    btnReset.addEventListener('click', () => {
        protocol.sendReset();
        canvasRenderer.clearTrail();
        canvasRenderer.resetView();
        showToast('Origin reset', 'info');
    });

    // Go home (return to origin)
    btnHome.addEventListener('click', () => {
        const speed = parseFloat(document.getElementById('speedSlider').value) || 0.3;
        protocol.sendGoto(0, 0, speed);
        canvasRenderer.setTarget(0, 0);
        showToast('Returning to origin', 'info');
    });
}

// =============================================================================
// Zoom Controls
// =============================================================================

function setupZoomControls() {
    const btnZoomIn = document.getElementById('btnZoomIn');
    const btnZoomOut = document.getElementById('btnZoomOut');
    const btnResetView = document.getElementById('btnResetView');
    const btnCenterRobot = document.getElementById('btnCenterRobot');

    // Zoom in
    btnZoomIn.addEventListener('click', () => {
        canvasRenderer.zoomIn();
    });

    // Zoom out
    btnZoomOut.addEventListener('click', () => {
        canvasRenderer.zoomOut();
    });

    // Reset view
    btnResetView.addEventListener('click', () => {
        canvasRenderer.resetView();
        showToast('View reset', 'info');
    });

    // Center on robot
    btnCenterRobot.addEventListener('click', () => {
        canvasRenderer.centerOnRobot();
        showToast('Centered on robot', 'info');
    });
}

// =============================================================================
// Calibration Controls
// =============================================================================

function setupCalibrationControls() {
    const btnTestLeft = document.getElementById('btnTestLeft');
    const btnTestRight = document.getElementById('btnTestRight');
    const btnTestBoth = document.getElementById('btnTestBoth');
    const btnStopMotors = document.getElementById('btnStopMotors');
    const btnResetEncoders = document.getElementById('btnResetEncoders');

    // Test left motor
    btnTestLeft.addEventListener('click', () => {
        protocol.send({ cmd: 'CALIBRATE_MOTOR', motor: 'left', pwm: 255 });
        showToast('Testing left motor...', 'info');
    });

    // Test right motor
    btnTestRight.addEventListener('click', () => {
        protocol.send({ cmd: 'CALIBRATE_MOTOR', motor: 'right', pwm: 255 });
        showToast('Testing right motor...', 'info');
    });

    // Test both motors
    btnTestBoth.addEventListener('click', () => {
        protocol.send({ cmd: 'CALIBRATE_MOTOR', motor: 'both', pwm: 255 });
        showToast('Testing both motors...', 'info');
    });

    // Stop motors
    btnStopMotors.addEventListener('click', () => {
        protocol.send({ cmd: 'CALIBRATE_STOP' });
        showToast('Motors stopped', 'info');
    });

    // Reset encoders
    btnResetEncoders.addEventListener('click', () => {
        protocol.send({ cmd: 'RESET_ENCODERS' });
        showToast('Encoders reset to zero', 'info');
    });
}

// =============================================================================
// Toast Notifications
// =============================================================================

function showToast(message, type = 'info') {
    const container = document.getElementById('toastContainer');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;

    container.appendChild(toast);

    // Auto remove after 3 seconds
    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateX(100%)';
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

// =============================================================================
// Demo Mode (for testing without robot)
// =============================================================================

function startDemoMode() {
    console.log('[App] Starting demo mode...');

    // Simulate robot movement
    let x = 0, y = 0, theta = 0;
    let targetX = 0, targetY = 0;

    setInterval(() => {
        // Simulate telemetry
        const data = {
            status: 'IDLE',
            pose: { x, y, theta },
            battery: 11.5
        };

        updateTelemetryDisplay(data);

        // Simulate slow drift for demo
        theta += 0.01;
        x = Math.sin(theta * 2) * 0.5;
        y = Math.cos(theta * 2) * 0.5;
    }, 50);
}

// Uncomment to enable demo mode without real robot
// window.addEventListener('load', () => { setTimeout(startDemoMode, 2000); });
