#ifndef IMU_H
#define IMU_H

#include <Arduino.h>

// IMU data structure
struct IMUData {
    float accelX, accelY, accelZ;   // m/s^2
    float gyroX, gyroY, gyroZ;      // rad/s
    float magX, magY, magZ;         // uT
    float heading;                   // fused heading in radians
    bool valid;
};

// IMU functions
bool imu_init();
void imu_update();
IMUData imu_getData();

// Individual readings
float imu_getHeading();
float imu_getGyroZ();      // Yaw rate in rad/s
bool imu_isCalibrated();
bool imu_isMagAvailable();  // Check if magnetometer is available for sensor fusion

// Calibration
void imu_calibrate();
void imu_resetHeading();

#endif // IMU_H
