#include "motors.h"
#include "config.h"

/*
 * DRV8833 motor driver
 * Each motor has fwd/bwd pwm pins
 */

#define CH_RIGHT_FWD 0
#define CH_RIGHT_BWD 1
#define CH_LEFT_FWD 2
#define CH_LEFT_BWD 3

void motors_init() {
    ledcSetup(CH_RIGHT_FWD, PWM_FREQUENCY, PWM_RESOLUTION);
    ledcSetup(CH_RIGHT_BWD, PWM_FREQUENCY, PWM_RESOLUTION);
    ledcSetup(CH_LEFT_FWD, PWM_FREQUENCY, PWM_RESOLUTION);
    ledcSetup(CH_LEFT_BWD, PWM_FREQUENCY, PWM_RESOLUTION);
    
    ledcAttachPin(RIGHT_FWD, CH_RIGHT_FWD);
    ledcAttachPin(RIGHT_BWD, CH_RIGHT_BWD);
    ledcAttachPin(LEFT_FWD, CH_LEFT_FWD);
    ledcAttachPin(LEFT_BWD, CH_LEFT_BWD);
    
    motors_stop();
    
    Serial.println("[motor] drv8833 init");
}

// pwm -255 to 255, negative = backwards
void motors_setSpeed(int16_t leftPWM, int16_t rightPWM) {
    leftPWM = constrain(leftPWM, -MAX_PWM, MAX_PWM);
    rightPWM = constrain(rightPWM, -MAX_PWM, MAX_PWM);
    
    // right
    if (rightPWM >= 0) {
        ledcWrite(CH_RIGHT_FWD, rightPWM);
        ledcWrite(CH_RIGHT_BWD, 0);
    } else {
        ledcWrite(CH_RIGHT_FWD, 0);
        ledcWrite(CH_RIGHT_BWD, -rightPWM);
    }
    
    // left
    if (leftPWM >= 0) {
        ledcWrite(CH_LEFT_FWD, leftPWM);
        ledcWrite(CH_LEFT_BWD, 0);
    } else {
        ledcWrite(CH_LEFT_FWD, 0);
        ledcWrite(CH_LEFT_BWD, -leftPWM);
    }
}

void motors_setLeftSpeed(int16_t pwm) {
    pwm = constrain(pwm, -MAX_PWM, MAX_PWM);
    if (pwm >= 0) {
        ledcWrite(CH_LEFT_FWD, pwm);
        ledcWrite(CH_LEFT_BWD, 0);
    } else {
        ledcWrite(CH_LEFT_FWD, 0);
        ledcWrite(CH_LEFT_BWD, -pwm);
    }
}

void motors_setRightSpeed(int16_t pwm) {
    pwm = constrain(pwm, -MAX_PWM, MAX_PWM);
    if (pwm >= 0) {
        ledcWrite(CH_RIGHT_FWD, pwm);
        ledcWrite(CH_RIGHT_BWD, 0);
    } else {
        ledcWrite(CH_RIGHT_FWD, 0);
        ledcWrite(CH_RIGHT_BWD, -pwm);
    }
}

void motors_stop() {
    ledcWrite(CH_RIGHT_FWD, 0);
    ledcWrite(CH_RIGHT_BWD, 0);
    ledcWrite(CH_LEFT_FWD, 0);
    ledcWrite(CH_LEFT_BWD, 0);
}

void motors_emergencyStop() {
    motors_stop();
    Serial.println("[motor] E-STOP");
}
