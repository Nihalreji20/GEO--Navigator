#include "imu.h"
#include "config.h"
#include <Wire.h>
#include <Adafruit_Sensor.h>
#include <Adafruit_LIS2MDL.h>        
#include <SparkFun_ISM330DHCX.h>

/*
 * IMU handling - gyro + magnetometer
 * 
 * The mag is connected through the IMU's passthrough but it's been
 * giving me problems. Currently just using gyro for heading.
 */

static SparkFun_ISM330DHCX gyro;
static Adafruit_LIS2MDL compass = Adafruit_LIS2MDL(12345);

// heading state
static float currentAngle = PI / 2.0f;  // start at 90deg (Y axis)
static float headingOffset = 0.0f;
static float lastGyroZ_dps = 0.0f;
static unsigned long lastUpdateTime = 0;

// mag stuff (disabled for now)
static bool magAvailable = false;
static float magRefHeading = 0.0f;
static float robotRefHeading = PI / 2.0f;

// complementary filter weight
// 1.0 = gyro only, <1.0 enables mag correction
// using both gyro + mag for drift correction
#define COMPLEMENTARY_ALPHA 0.995f

bool imu_init() {
    Wire.begin(IMU_SDA, IMU_SCL);
    Wire.setClock(IMU_I2C_FREQ);
    
    delay(100);
    
    // gyro first
    if (!gyro.begin()) {
        Serial.println("[imu] gyro init failed");
        return false;
    }
    
    gyro.setDeviceConfig();
    gyro.setBlockDataUpdate();
    gyro.setAccelDataRate(ISM_XL_ODR_104Hz);
    gyro.setGyroDataRate(ISM_GY_ODR_104Hz);
    gyro.setAccelFullScale(ISM_4g);
    gyro.setGyroFullScale(ISM_500dps);
    
    Serial.println("[imu] gyro ok");
    
    // debug - scan i2c to see what's there
    Serial.println("[i2c] scanning...");
    int found = 0;
    for (uint8_t addr = 1; addr < 127; addr++) {
        Wire.beginTransmission(addr);
        if (Wire.endTransmission() == 0) {
            Serial.printf("  found 0x%02X\n", addr);
            found++;
        }
    }
    Serial.printf("[i2c] %d devices\n", found);
    
    // try magnetometer - doesn't always work
    if (compass.begin()) {
        magAvailable = true;
        Serial.println("[imu] compass ok");
        
        sensors_event_t event;
        compass.getEvent(&event);
        float mx = event.magnetic.x - MAG_X_OFFSET;
        float my = event.magnetic.y - MAG_Y_OFFSET;
        magRefHeading = atan2(my, mx);
        robotRefHeading = PI / 2.0f;
    } else {
        magAvailable = false;
        Serial.println("[imu] compass failed - gyro only mode");
    }
    
    lastUpdateTime = micros();
    currentAngle = PI / 2.0f;
    headingOffset = 0.0f;
    
    Serial.printf("[imu] heading: %.1f deg\n", currentAngle * 180.0f / PI);
    
    return true;
}

// called at 50hz from physics task
void imu_update() {
    unsigned long now = micros();
    float dt = (now - lastUpdateTime) / 1000000.0f;
    lastUpdateTime = now;
    
    if (dt <= 0 || dt > 0.1f) dt = 0.02f;  // sanity check
    
    // read gyro
    if (gyro.checkStatus()) {
        sfe_ism_data_t gyroData;
        gyro.getGyro(&gyroData);
        
        // apply drift correction (my gyro has a lot of drift)
        float rawZ = gyroData.zData - GYRO_Z_DRIFT;
        float gyroZ_dps = rawZ * GYRO_SCALE;
        lastGyroZ_dps = gyroZ_dps;
        
        // integrate if actually rotating (deadband)
        if (fabs(gyroZ_dps) > 0.1f) {
            currentAngle += gyroZ_dps * (PI / 180.0f) * dt;
        }
    }
    
    // mag correction (currently disabled via COMPLEMENTARY_ALPHA = 1.0)
    // keeping the code in case I want to try again later
    if (magAvailable && COMPLEMENTARY_ALPHA < 1.0f) {
        sensors_event_t event;
        compass.getEvent(&event);
        
        float mx = event.magnetic.x - MAG_X_OFFSET;
        float my = event.magnetic.y - MAG_Y_OFFSET;
        
        float currentMagHeading = atan2(my, mx);
        
        // how much has mag rotated since reset
        float magDelta = currentMagHeading - magRefHeading;
        while (magDelta > PI) magDelta -= 2.0f * PI;
        while (magDelta < -PI) magDelta += 2.0f * PI;
        
        float expectedHeading = robotRefHeading + magDelta;
        while (expectedHeading > PI) expectedHeading -= 2.0f * PI;
        while (expectedHeading < -PI) expectedHeading += 2.0f * PI;
        
        // blend
        float diff = expectedHeading - currentAngle;
        while (diff > PI) diff -= 2.0f * PI;
        while (diff < -PI) diff += 2.0f * PI;
        
        currentAngle += (1.0f - COMPLEMENTARY_ALPHA) * diff;
    }
    
    // normalize
    while (currentAngle > PI) currentAngle -= 2.0f * PI;
    while (currentAngle < -PI) currentAngle += 2.0f * PI;
}

float imu_getHeading() {
    return currentAngle + headingOffset;
}

float imu_getGyroZ() {
    return lastGyroZ_dps * (PI / 180.0f);
}

IMUData imu_getData() {
    IMUData data;
    data.heading = currentAngle + headingOffset;
    data.gyroZ = lastGyroZ_dps * (PI / 180.0f);
    data.valid = true;
    return data;
}

bool imu_isCalibrated() {
    return true;  // "calibrated" lol
}

bool imu_isMagAvailable() {
    return magAvailable;
}

// reset heading to 90deg (facing Y)
void imu_resetHeading() {
    headingOffset = (PI / 2.0f) - currentAngle;
    
    if (magAvailable) {
        sensors_event_t event;
        compass.getEvent(&event);
        float mx = event.magnetic.x - MAG_X_OFFSET;
        float my = event.magnetic.y - MAG_Y_OFFSET;
        magRefHeading = atan2(my, mx);
        robotRefHeading = PI / 2.0f;
    }
    
    Serial.println("[imu] heading reset");
}

void imu_calibrate() {
    // just prints raw values for manual calibration
    if (magAvailable) {
        sensors_event_t event;
        compass.getEvent(&event);
        Serial.printf("[mag] raw: %.2f, %.2f, %.2f\n", 
                      event.magnetic.x, event.magnetic.y, event.magnetic.z);
    }
}
