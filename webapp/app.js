/*
 * GeoNavigator - main app
 * connects to robot over websocket, handles UI
 */

document.addEventListener('DOMContentLoaded', () => {
    console.log('init...');

    canvasRenderer = new CanvasRenderer('navigatorCanvas');
    pathAuthor = new PathAuthor(canvasRenderer);

    setupConnectionHandlers();
    setupNavigationControls();
    setupToolButtons();
    setupQuickActions();
    setupZoomControls();
    setupCalibrationControls();

    protocol.connect();
});

// connection status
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
    if (data.pose) {
        canvasRenderer.updateRobotPose(data.pose.x, data.pose.y, data.pose.theta);
    }

    if (data.target) {
        canvasRenderer.setTarget(data.target.x, data.target.y);
    } else if (data.status === 'IDLE') {
        canvasRenderer.clearTarget();
    }

    // status badge
    const stateEl = document.getElementById('robotState');
    if (stateEl && data.status) {
        stateEl.textContent = data.status;
        stateEl.className = 'status-value state-badge ' + data.status.toLowerCase();
    }

    // position display
    if (data.pose) {
        const posXEl = document.getElementById('posX');
        const posYEl = document.getElementById('posY');
        const headingEl = document.getElementById('heading');

        if (posXEl) posXEl.textContent = `${data.pose.x.toFixed(3)} m`;
        if (posYEl) posYEl.textContent = `${data.pose.y.toFixed(3)} m`;
        if (headingEl) headingEl.textContent = `${(data.pose.theta * 180 / Math.PI).toFixed(1)}°`;
    }

    // battery (3S lipo)
    if (data.battery) {
        const batteryBar = document.getElementById('batteryBar');
        const batteryText = document.getElementById('batteryText');

        const minV = 9.9, maxV = 12.6;
        const percentage = Math.max(0, Math.min(100, (data.battery - minV) / (maxV - minV) * 100));

        if (batteryBar) {
            batteryBar.style.setProperty('--battery-level', `${percentage}%`);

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

    // encoder counts (for calibration)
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

// nav controls
function setupNavigationControls() {
    const btnGoto = document.getElementById('btnGoto');
    const btnStop = document.getElementById('btnStop');
    const targetXInput = document.getElementById('targetX');
    const targetYInput = document.getElementById('targetY');
    const speedSlider = document.getElementById('speedSlider');
    const speedValue = document.getElementById('speedValue');

    btnGoto.addEventListener('click', () => {
        const x = parseFloat(targetXInput.value) || 0;
        const y = parseFloat(targetYInput.value) || 0;
        const speed = parseFloat(speedSlider.value) || 0.3;

        protocol.sendGoto(x, y, speed);
        canvasRenderer.setTarget(x, y);
        showToast(`Going to (${x.toFixed(1)}, ${y.toFixed(1)})`, 'info');
    });

    btnStop.addEventListener('click', () => {
        protocol.sendStop();
        canvasRenderer.clearTarget();
        showToast('Stopped', 'info');
    });

    speedSlider.addEventListener('input', () => {
        speedValue.textContent = `${parseFloat(speedSlider.value).toFixed(2)} m/s`;
    });

    // keyboard shortcuts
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

// shape tools
function setupToolButtons() {
    const btnDrawSquare = document.getElementById('btnDrawSquare');
    const btnDrawCircle = document.getElementById('btnDrawCircle');
    const btnDrawTriangle = document.getElementById('btnDrawTriangle');
    const btnClickMode = document.getElementById('btnClickMode');
    const btnClearPath = document.getElementById('btnClearPath');
    const btnExecutePath = document.getElementById('btnExecutePath');
    const shapeSizeInput = document.getElementById('shapeSize');
    const speedSlider = document.getElementById('speedSlider');

    btnDrawSquare.addEventListener('click', () => pathAuthor.setMode('square'));
    btnDrawCircle.addEventListener('click', () => pathAuthor.setMode('circle'));
    btnDrawTriangle.addEventListener('click', () => pathAuthor.setMode('triangle'));
    btnClickMode.addEventListener('click', () => pathAuthor.setMode('click'));

    shapeSizeInput.addEventListener('input', () => {
        pathAuthor.setShapeSize(shapeSizeInput.value);
    });

    btnClearPath.addEventListener('click', () => {
        pathAuthor.clearPath();
        showToast('Path cleared', 'info');
    });

    btnExecutePath.addEventListener('click', () => {
        const waypoints = pathAuthor.getPath();
        if (waypoints.length === 0) {
            showToast('No waypoints', 'error');
            return;
        }

        const speed = parseFloat(speedSlider.value) || 0.3;
        protocol.sendPath(waypoints, speed);
        showToast(`Executing ${waypoints.length} waypoints`, 'success');
    });
}

function setupQuickActions() {
    const btnReset = document.getElementById('btnReset');
    const btnHome = document.getElementById('btnHome');

    btnReset.addEventListener('click', () => {
        protocol.sendReset();
        canvasRenderer.clearTrail();
        canvasRenderer.resetView();
        showToast('Origin reset', 'info');
    });

    btnHome.addEventListener('click', () => {
        const speed = parseFloat(document.getElementById('speedSlider').value) || 0.3;
        protocol.sendGoto(0, 0, speed);
        canvasRenderer.setTarget(0, 0);
        showToast('Going home', 'info');
    });
}

function setupZoomControls() {
    const btnZoomIn = document.getElementById('btnZoomIn');
    const btnZoomOut = document.getElementById('btnZoomOut');
    const btnResetView = document.getElementById('btnResetView');
    const btnCenterRobot = document.getElementById('btnCenterRobot');

    btnZoomIn.addEventListener('click', () => canvasRenderer.zoomIn());
    btnZoomOut.addEventListener('click', () => canvasRenderer.zoomOut());

    btnResetView.addEventListener('click', () => {
        canvasRenderer.resetView();
        showToast('View reset', 'info');
    });

    btnCenterRobot.addEventListener('click', () => {
        canvasRenderer.centerOnRobot();
        showToast('Centered', 'info');
    });
}

// calibration panel
function setupCalibrationControls() {
    const btnTestLeft = document.getElementById('btnTestLeft');
    const btnTestRight = document.getElementById('btnTestRight');
    const btnTestBoth = document.getElementById('btnTestBoth');
    const btnStopMotors = document.getElementById('btnStopMotors');
    const btnResetEncoders = document.getElementById('btnResetEncoders');

    btnTestLeft.addEventListener('click', () => {
        protocol.send({ cmd: 'CALIBRATE_MOTOR', motor: 'left', pwm: 255 });
        showToast('Testing left...', 'info');
    });

    btnTestRight.addEventListener('click', () => {
        protocol.send({ cmd: 'CALIBRATE_MOTOR', motor: 'right', pwm: 255 });
        showToast('Testing right...', 'info');
    });

    btnTestBoth.addEventListener('click', () => {
        protocol.send({ cmd: 'CALIBRATE_MOTOR', motor: 'both', pwm: 255 });
        showToast('Testing both...', 'info');
    });

    btnStopMotors.addEventListener('click', () => {
        protocol.send({ cmd: 'CALIBRATE_STOP' });
        showToast('Motors stopped', 'info');
    });

    btnResetEncoders.addEventListener('click', () => {
        protocol.send({ cmd: 'RESET_ENCODERS' });
        showToast('Encoders reset', 'info');
    });
}

// toast notifications
function showToast(message, type = 'info') {
    const container = document.getElementById('toastContainer');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;

    container.appendChild(toast);

    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateX(100%)';
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

// demo mode for testing without robot
// uncomment to use
/*
function startDemoMode() {
    console.log('demo mode');
    let x = 0, y = 0, theta = 0;

    setInterval(() => {
        const data = {
            status: 'IDLE',
            pose: { x, y, theta },
            battery: 11.5
        };
        updateTelemetryDisplay(data);

        theta += 0.01;
        x = Math.sin(theta * 2) * 0.5;
        y = Math.cos(theta * 2) * 0.5;
    }, 50);
}
window.addEventListener('load', () => setTimeout(startDemoMode, 2000));
*/
