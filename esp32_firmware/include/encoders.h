#ifndef ENCODERS_H
#define ENCODERS_H

#include <Arduino.h>

// Encoder counts (extern for direct access if needed)
extern volatile long leftEncoderCount;
extern volatile long rightEncoderCount;

// Initialization
void encoders_init();

// Get counts
void encoders_getCounts(volatile long* left, volatile long* right);
long encoders_getLeftCount();
long encoders_getRightCount();
void encoders_reset();

// Helper functions
float encoders_getDistanceM();   // Average distance in meters
long encoders_getDifferential(); // Left - Right counts

#endif // ENCODERS_H
