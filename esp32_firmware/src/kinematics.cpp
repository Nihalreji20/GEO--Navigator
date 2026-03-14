#include "kinematics.h"
#include "encoders.h"
#include "imu.h"
#include "config.h"

/*
 * Dead reckoning - uses gyro for heading, encoders for distance
 * Gyro is more reliable during rotation so we use that as primary heading source
 */

static Pose currentPose = {0.0f, 0.0f, PI / 2.0f};  // start facing +Y
static float linearVelocity = 0.0f;
static float angularVelocity = 0.0f;

static long prevLeftCount = 0;
static long prevRightCount = 0;

void kinematics_init() {
    currentPose.x = 0.0f;
    currentPose.y = 0.0f;
    currentPose.theta = PI / 2.0f;  // 90deg = +Y
    
    linearVelocity = 0.0f;
    angularVelocity = 0.0f;
    
    prevLeftCount = 0;
    prevRightCount = 0;
    
    Serial.println("[kin] init at origin, heading 90deg");
}

// runs at 50hz
void kinematics_update(float dt) {
    volatile long leftCount, rightCount;
    encoders_getCounts(&leftCount, &rightCount);
    
    long deltaLeft = leftCount - prevLeftCount;
    long deltaRight = rightCount - prevRightCount;
    
    prevLeftCount = leftCount;
    prevRightCount = rightCount;
    
    float distLeft = deltaLeft * METERS_PER_COUNT;
    float distRight = deltaRight * METERS_PER_COUNT;
    float distCenter = (distLeft + distRight) / 2.0f;
    
    // use gyro heading (matches what state machine sees)
    float heading = imu_getHeading();
    currentPose.theta = heading;
    
    // update position
    currentPose.x += distCenter * cos(heading);
    currentPose.y += distCenter * sin(heading);
    
    if (dt > 0) {
        linearVelocity = distCenter / dt;
        angularVelocity = imu_getGyroZ();
    }
}

Pose kinematics_getPose() {
    return currentPose;
}

void kinematics_setPose(float x, float y, float theta) {
    currentPose.x = x;
    currentPose.y = y;
    currentPose.theta = theta;
    
    // normalize
    while (currentPose.theta > PI) currentPose.theta -= 2.0f * PI;
    while (currentPose.theta < -PI) currentPose.theta += 2.0f * PI;
}

void kinematics_reset() {
    currentPose.x = 0.0f;
    currentPose.y = 0.0f;
    currentPose.theta = PI / 2.0f;
    
    encoders_reset();
    prevLeftCount = 0;
    prevRightCount = 0;
    
    imu_resetHeading();
    
    Serial.println("[kin] reset to origin");
}

float kinematics_getLinearVelocity() {
    return linearVelocity;
}

float kinematics_getAngularVelocity() {
    return angularVelocity;
}

float kinematics_distanceTo(float targetX, float targetY) {
    float dx = targetX - currentPose.x;
    float dy = targetY - currentPose.y;
    return sqrt(dx * dx + dy * dy);
}

float kinematics_headingTo(float targetX, float targetY) {
    float dx = targetX - currentPose.x;
    float dy = targetY - currentPose.y;
    return atan2(dy, dx);
}

float kinematics_headingError(float targetHeading) {
    float error = targetHeading - currentPose.theta;
    while (error > PI) error -= 2.0f * PI;
    while (error < -PI) error += 2.0f * PI;
    return error;
}
