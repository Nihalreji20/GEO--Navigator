#ifndef STATE_MACHINE_H
#define STATE_MACHINE_H

#include <Arduino.h>
#include "kinematics.h"

// Robot states
enum class RobotState {
    IDLE,       // Waiting for commands
    ROTATING,   // Turning to face target
    MOVING,     // Moving toward target
    ARRIVED,    // Reached target (brief pause before IDLE)
    ERROR       // Error state
};

// Waypoint structure for path following
struct Waypoint {
    float x;
    float y;
    float speed;
};

// State machine functions
void stateMachine_init();
void stateMachine_update(float dt);

// Command interface
void stateMachine_goTo(float x, float y, float speed);
void stateMachine_goToPath(Waypoint* waypoints, int count);
void stateMachine_stop();
void stateMachine_emergencyStop();

// Status access
RobotState stateMachine_getState();
const char* stateMachine_getStateString();
bool stateMachine_isBusy();

// Target access
float stateMachine_getTargetX();
float stateMachine_getTargetY();

// Waypoint progress
int stateMachine_getWaypointProgress();
int stateMachine_getWaypointTotal();

#endif // STATE_MACHINE_H
