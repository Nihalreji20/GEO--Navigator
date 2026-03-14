#include "encoders.h"
#include "config.h"

/*
 * Quadrature encoder handling
 * Both encoders now increment for forward (had to fix left wheel wiring)
 */

volatile long leftEncoderCount = 0;
volatile long rightEncoderCount = 0;

static portMUX_TYPE encoderMux = portMUX_INITIALIZER_UNLOCKED;

// ISRs - quadrature decoding
void IRAM_ATTR rightEncoderISR() {
    int a = digitalRead(RIGHT_ENC_A);
    int b = digitalRead(RIGHT_ENC_B);
    
    if (a == b) {
        rightEncoderCount++;
    } else {
        rightEncoderCount--;
    }
}

void IRAM_ATTR leftEncoderISR() {
    int a = digitalRead(LEFT_ENC_A);
    int b = digitalRead(LEFT_ENC_B);
    
    // fixed wiring - no longer need to invert
    if (a == b) {
        leftEncoderCount++;
    } else {
        leftEncoderCount--;
    }
}

void encoders_init() {
    pinMode(LEFT_ENC_A, INPUT_PULLUP);
    pinMode(LEFT_ENC_B, INPUT_PULLUP);
    pinMode(RIGHT_ENC_A, INPUT_PULLUP);
    pinMode(RIGHT_ENC_B, INPUT_PULLUP);
    
    attachInterrupt(digitalPinToInterrupt(LEFT_ENC_A), leftEncoderISR, CHANGE);
    attachInterrupt(digitalPinToInterrupt(RIGHT_ENC_A), rightEncoderISR, CHANGE);
    
    encoders_reset();
    
    Serial.println("[enc] init ok");
    // Serial.printf("[enc] cpr=%d m/count=%.6f\n", ENCODER_CPR, METERS_PER_COUNT);
}

void encoders_getCounts(volatile long* left, volatile long* right) {
    portENTER_CRITICAL(&encoderMux);
    *left = leftEncoderCount;
    *right = rightEncoderCount;
    portEXIT_CRITICAL(&encoderMux);
}

void encoders_reset() {
    portENTER_CRITICAL(&encoderMux);
    leftEncoderCount = 0;
    rightEncoderCount = 0;
    portEXIT_CRITICAL(&encoderMux);
}

long encoders_getLeftCount() {
    long count;
    portENTER_CRITICAL(&encoderMux);
    count = leftEncoderCount;
    portEXIT_CRITICAL(&encoderMux);
    return count;
}

long encoders_getRightCount() {
    long count;
    portENTER_CRITICAL(&encoderMux);
    count = rightEncoderCount;
    portEXIT_CRITICAL(&encoderMux);
    return count;
}

float encoders_getDistanceM() {
    volatile long left, right;
    encoders_getCounts(&left, &right);
    float avgCounts = (left + right) / 2.0f;
    return avgCounts * METERS_PER_COUNT;
}

long encoders_getDifferential() {
    volatile long left, right;
    encoders_getCounts(&left, &right);
    return left - right;
}
