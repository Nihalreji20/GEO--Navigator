#ifndef MOTORS_H
#define MOTORS_H

#include <Arduino.h>

// Motor control functions
void motors_init();
void motors_setSpeed(int16_t left_pwm, int16_t right_pwm);
void motors_stop();
void motors_brake();

// Individual motor control
void motors_setLeftSpeed(int16_t pwm);
void motors_setRightSpeed(int16_t pwm);

// Emergency stop
void motors_emergencyStop();

#endif // MOTORS_H
