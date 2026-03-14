# GeoNavigator

A small robot that can navigate to coordinates using dead reckoning. Built for a robotics project.

## Demo

[![GeoNavigator Demo](https://img.youtube.com/vi/wE72Vkd57ok/maxresdefault.jpg)](https://www.youtube.com/watch?v=wE72Vkd57ok)

*Watch the robot autonomously draw a square, triangle, circle, and trace the Ursa Minor constellation!*

## What it does

- Drives to waypoints you set on a web interface
- Tracks position using wheel encoders + gyro
- Hosts its own WiFi so you can control it from your phone/laptop
- Can draw shapes (squares, circles, triangles)

## Hardware I used

- ESP32 DevKit V1
- DRV8833 Motor Driver Module
- N20 Gear Motors with Encoders (x2) - 6V, 200RPM, 50:1 ratio
- ISM330DHCX IMU Breakout Board
- LSM303AGR IMU Breakout Board
- 3S LiPo Battery (11.1V, 1000mAh)
- Wheels (34mm diameter) x2
- Ball Caster Wheel
- Acrylic Chassis

## Wiring

```
ESP32          Component
-----          ---------
GPIO14    →    Right Motor Forward
GPIO27    →    Right Motor Backward
GPIO26    →    Left Motor Forward
GPIO25    →    Left Motor Backward
GPIO4     →    Left Encoder A
GPIO18    →    Left Encoder B
GPIO19    →    Right Encoder A
GPIO23    →    Right Encoder B
GPIO21    →    IMU SDA
GPIO22    →    IMU SCL
```

## How to set up

You need PlatformIO installed (I used the VS Code extension).

```bash
cd esp32_firmware

# flash the firmware
pio run -t upload

# upload the web files
pio run -t uploadfs
```

Then connect to the WiFi called "GeoNavigator" (password is `navigate123`) and go to http://192.168.4.1 in your browser.

## Calibration

You'll probably need to calibrate it for your robot. The important values are in `include/config.h`:

```cpp
#define WHEEL_DIAMETER_MM 34.0f    // measure your wheels
#define WHEEL_BASE_MM 160.0f       // distance between wheels
#define ENCODER_CPR 549            // encoder counts per revolution
```

For the encoder calibration, I pushed the robot exactly 1 meter by hand and checked how many encoder counts it reported, then adjusted CPR until the distance matched.

## How it works

The ESP32 runs two tasks:
- **Core 0** - Physics loop at 50Hz (reads sensors, runs PID, controls motors)
- **Core 1** - Handles WebSocket and sends telemetry

For navigation it uses a simple turn-then-drive approach:
1. Calculate heading to target
2. Rotate until facing the target
3. Drive straight until reaching the target
4. Move to next waypoint

The heading comes from the gyro (fast but drifts) combined with magnetometer (slow but absolute) using a complementary filter.

## Files

```
esp32_firmware/
├── src/
│   ├── main.cpp              # setup and freertos tasks
│   ├── imu.cpp               # gyro + magnetometer
│   ├── encoders.cpp          # quadrature decoding
│   ├── kinematics.cpp        # position tracking
│   ├── state_machine.cpp     # navigation logic
│   └── websocket_handler.cpp # communication
├── include/
│   └── config.h              # all the calibration values
└── data/                     # web interface files

webapp/                       # source for the web interface
```

## Web interface commands

The interface talks to the robot over WebSocket (port 81) using JSON:

```json
// go to a point
{"cmd": "GOTO", "target": {"x": 1.0, "y": 0.5}, "speed": 0.3}

// follow a path
{"cmd": "PATH", "waypoints": [{"x": 0, "y": 1}, {"x": 1, "y": 1}], "speed": 0.3}

// stop
{"cmd": "STOP"}

// reset position to origin
{"cmd": "RESET"}
```

## License

MIT