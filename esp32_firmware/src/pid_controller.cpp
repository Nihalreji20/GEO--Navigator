#include "pid_controller.h"
#include "config.h"

/*
 * Basic PID controller
 * Outputs PWM values directly, not velocity
 */

PIDController::PIDController(float kp, float ki, float kd, float outputMin, float outputMax)
    : kp(kp), ki(ki), kd(kd), outputMin(outputMin), outputMax(outputMax),
      integral(0.0f), lastError(0.0f), firstRun(true) {}

float PIDController::compute(float setpoint, float measurement, float dt) {
    float error = setpoint - measurement;
    
    // P
    float pTerm = kp * error;
    
    // I with anti-windup
    integral += error * dt;
    float maxIntegral = (outputMax - outputMin) / (2.0f * ki + 0.001f);
    integral = constrain(integral, -maxIntegral, maxIntegral);
    float iTerm = ki * integral;
    
    // D (skip on first run)
    float dTerm = 0.0f;
    if (!firstRun && dt > 0) {
        float derivative = (error - lastError) / dt;
        dTerm = kd * derivative;
    }
    firstRun = false;
    lastError = error;
    
    float output = pTerm + iTerm + dTerm;
    return constrain(output, outputMin, outputMax);
}

void PIDController::reset() {
    integral = 0.0f;
    lastError = 0.0f;
    firstRun = true;
}

void PIDController::setGains(float newKp, float newKi, float newKd) {
    kp = newKp;
    ki = newKi;
    kd = newKd;
}

void PIDController::setOutputLimits(float min, float max) {
    outputMin = min;
    outputMax = max;
}

// global controllers
PIDController distancePID(
    KP_DISTANCE, KI_DISTANCE, KD_DISTANCE,
    0.0f, (float)MAX_PWM
);

PIDController headingPID(
    KP_HEADING, KI_HEADING, KD_HEADING,
    -(float)MAX_PWM, (float)MAX_PWM
);

void pid_init() {
    distancePID.reset();
    headingPID.reset();
    Serial.println("[pid] init");
}
