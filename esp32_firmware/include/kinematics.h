#ifndef KINEMATICS_H
#define KINEMATICS_H

#include <Arduino.h>

// Robot pose structure
struct Pose {
    float x;        // Position X in meters
    float y;        // Position Y in meters
    float theta;    // Heading in radians (-PI to PI)
};

// Kinematics functions
void kinematics_init();
void kinematics_update(float dt);

// Pose access
Pose kinematics_getPose();
void kinematics_setPose(float x, float y, float theta);
void kinematics_reset();

// Velocity access
float kinematics_getLinearVelocity();
float kinematics_getAngularVelocity();

// Distance calculations
float kinematics_distanceTo(float targetX, float targetY);
float kinematics_headingTo(float targetX, float targetY);
float kinematics_headingError(float targetHeading);

#endif // KINEMATICS_H
