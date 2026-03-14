#ifndef CONFIG_H
#define CONFIG_H

// wifi ap settings
#define WIFI_AP_SSID "GeoNavigator"
#define WIFI_AP_PASS "navigate123"
#define WIFI_CHANNEL 6

// ---- Motor pins (DRV8833) ----
// right motor
#define RIGHT_FWD 14
#define RIGHT_BWD 27
// left motor  
#define LEFT_FWD 26
#define LEFT_BWD 25

// ---- Encoder pins ----
#define LEFT_ENC_A 4
#define LEFT_ENC_B 18
#define RIGHT_ENC_A 19
#define RIGHT_ENC_B 23

// ---- IMU ----
#define IMU_SDA 21
#define IMU_SCL 22
#define IMU_I2C_FREQ 400000
#define ISM330DHCX_ADDR 0x6A

// ---- Calibrated values ----
// measured jan 21
#define WHEEL_DIAMETER_MM 34.0f
#define WHEEL_BASE_MM 160.0f
// #define ENCODER_CPR 720   // theoretical
// #define ENCODER_CPR 576   // first calibration - still 5% off
#define ENCODER_CPR 549      // works now after more testing

// derived
#define WHEEL_CIRCUMFERENCE_M ((WHEEL_DIAMETER_MM * 3.14159265359f) / 1000.0f)
#define WHEEL_BASE_M (WHEEL_BASE_MM / 1000.0f)
#define METERS_PER_COUNT (WHEEL_CIRCUMFERENCE_M / ENCODER_CPR)
#define MM_PER_COUNT (WHEEL_DIAMETER_MM * 3.14159265359f / ENCODER_CPR)

// ---- Control loop ----
#define PID_LOOP_HZ 50
#define TELEMETRY_HZ 20
#define PID_LOOP_PERIOD_MS (1000 / PID_LOOP_HZ)
#define TELEMETRY_PERIOD_MS (1000 / TELEMETRY_HZ)

// pwm
#define PWM_FREQUENCY 5000
#define PWM_RESOLUTION 8
#define MIN_PWM 150   // motors don't move below this
#define MAX_PWM 255

// speed limits
#define MAX_SPEED_MPS 0.4f
#define MAX_ANGULAR_VEL 1.5f

// ---- PID gains ----
// rotation - tuned by trial and error tbh
#define KP_ROTATION 150.0f
#define KI_ROTATION 5.0f
#define KD_ROTATION 20.0f

#define KP_HEADING KP_ROTATION
#define KI_HEADING KI_ROTATION
#define KD_HEADING KD_ROTATION

#define KP_STRAIGHT_LINE 50.0f  // keeps it driving straight

// distance control
#define KP_DISTANCE 200.0f
#define KI_DISTANCE 10.0f
#define KD_DISTANCE 30.0f

// ---- Navigation ----
#define POSITION_TOLERANCE_M 0.05f     // 5cm close enough
#define HEADING_TOLERANCE_RAD 0.087f   // ~5 degrees
#define MAX_WAYPOINTS 32

// ---- Network ----
#define WS_PORT 81
#define HTTP_PORT 80
#define MAX_WS_CLIENTS 4

// ---- IMU calibration ----
// from calibration routine - probably need to redo these
#define MAG_X_OFFSET -57.97f
#define MAG_Y_OFFSET 29.77f
#define MAG_Z_OFFSET -25.72f
#define GYRO_SCALE 0.00099f
#define GYRO_Z_DRIFT 200.0f  // my gyro has significant drift

#endif
