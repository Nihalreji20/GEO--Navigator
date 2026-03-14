#ifndef PID_CONTROLLER_H
#define PID_CONTROLLER_H

#include <Arduino.h>

// PID Controller class
class PIDController {
public:
    PIDController(float kp, float ki, float kd, float outputMin, float outputMax);
    
    float compute(float setpoint, float measurement, float dt);
    void reset();
    void setGains(float kp, float ki, float kd);
    void setOutputLimits(float min, float max);
    
    // For debugging
    float getLastError() const { return lastError; }
    float getIntegral() const { return integral; }
    
private:
    float kp, ki, kd;
    float outputMin, outputMax;
    float integral;
    float lastError;
    bool firstRun;
};

// Global PID controllers
extern PIDController distancePID;
extern PIDController headingPID;

// Initialize controllers
void pid_init();

#endif // PID_CONTROLLER_H
