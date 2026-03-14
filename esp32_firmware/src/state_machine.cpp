#include "state_machine.h"
#include "kinematics.h"
#include "motors.h"
#include "encoders.h"
#include "imu.h"
#include "config.h"

/*
 * State machine for navigation
 * Basic turn-then-drive approach with waypoint queuing
 * 
 * v2 - added waypoint queue so it can do paths
 */

static RobotState currentState = RobotState::IDLE;

// target
static float targetX = 0.0f;
static float targetY = 0.0f;
static float targetHeading = 0.0f;
static float targetDistance = 0.0f;

// waypoint queue
static Waypoint waypointQueue[MAX_WAYPOINTS];
static int waypointCount = 0;
static int currentWaypointIndex = 0;

// for tracking distance during drive
static long driveStartLeftCount = 0;
static long driveStartRightCount = 0;
static float distanceToTravel = 0.0f;

static const char* stateNames[] = {
    "IDLE", "ROTATING", "DRIVING", "ARRIVED", "ERROR"
};

// helpers
static float calculateTargetHeading(float tx, float ty) {
    Pose pose = kinematics_getPose();
    float dx = tx - pose.x;
    float dy = ty - pose.y;
    return atan2(dy, dx);
}

static float calculateTargetDistance(float tx, float ty) {
    Pose pose = kinematics_getPose();
    float dx = tx - pose.x;
    float dy = ty - pose.y;
    return sqrt(dx * dx + dy * dy);
}

static float normalizeAngle(float angle) {
    while (angle > PI) angle -= 2.0f * PI;
    while (angle < -PI) angle += 2.0f * PI;
    return angle;
}

static void startWaypoint(int index) {
    if (index >= waypointCount) {
        currentState = RobotState::IDLE;
        Serial.println("[nav] all waypoints done");
        return;
    }
    
    currentWaypointIndex = index;
    targetX = waypointQueue[index].x;
    targetY = waypointQueue[index].y;
    targetHeading = calculateTargetHeading(targetX, targetY);
    targetDistance = calculateTargetDistance(targetX, targetY);
    
    currentState = RobotState::ROTATING;
    
    Serial.printf("[nav] wp %d/%d: (%.2f,%.2f) hdg=%.1f dist=%.2f\n",
                  index + 1, waypointCount, targetX, targetY, 
                  targetHeading * 180.0f / PI, targetDistance);
}

void stateMachine_init() {
    currentState = RobotState::IDLE;
    waypointCount = 0;
    currentWaypointIndex = 0;
    Serial.println("[state] init");
}

// main update - runs at 50hz
void stateMachine_update(float dt) {
    
    switch (currentState) {
        
        case RobotState::IDLE:
            // nothing to do
            break;
        
        case RobotState::ROTATING: {
            float currentHeading = imu_getHeading();
            float headingError = normalizeAngle(targetHeading - currentHeading);
            
            // check if we're close enough
            if (fabs(headingError) < HEADING_TOLERANCE_RAD) {
                motors_stop();
                driveStartLeftCount = encoders_getLeftCount();
                driveStartRightCount = encoders_getRightCount();
                distanceToTravel = targetDistance;
                currentState = RobotState::MOVING;
                Serial.printf("[nav] rotate done, driving %.2fm\n", distanceToTravel);
                break;
            }
            
            // p control for rotation
            float turnPWM = headingError * KP_ROTATION;
            turnPWM = constrain(turnPWM, -MAX_PWM, MAX_PWM);
            
            // minimum pwm or motors wont move
            if (fabs(turnPWM) > 0 && fabs(turnPWM) < MIN_PWM) {
                turnPWM = (turnPWM > 0) ? MIN_PWM : -MIN_PWM;
            }
            
            int16_t leftPWM = (int16_t)(-turnPWM);
            int16_t rightPWM = (int16_t)(turnPWM);
            motors_setSpeed(leftPWM, rightPWM);
            break;
        }
        
        case RobotState::MOVING: {
            long leftCount = encoders_getLeftCount() - driveStartLeftCount;
            long rightCount = encoders_getRightCount() - driveStartRightCount;
            
            float avgCounts = (leftCount + rightCount) / 2.0f;
            float distanceTraveled = avgCounts * METERS_PER_COUNT;
            float remaining = distanceToTravel - distanceTraveled;
            
            if (remaining <= POSITION_TOLERANCE_M) {
                motors_stop();
                // snap to target pos (helps with accumulated error)
                Pose pose = kinematics_getPose();
                pose.x = targetX;
                pose.y = targetY;
                kinematics_setPose(pose.x, pose.y, pose.theta);
                currentState = RobotState::ARRIVED;
                Serial.printf("[nav] arrived at wp %d\n", currentWaypointIndex + 1);
                break;
            }
            
            // proportional speed based on distance
            float basePWM = remaining * KP_DISTANCE;
            basePWM = constrain(basePWM, MIN_PWM, MAX_PWM);
            
            // differential correction to drive straight
            long differential = leftCount - rightCount;
            float correction = differential * KP_STRAIGHT_LINE;
            correction = constrain(correction, -50.0f, 50.0f);
            
            int16_t leftPWM = (int16_t)(basePWM - correction);
            int16_t rightPWM = (int16_t)(basePWM + correction);
            leftPWM = constrain(leftPWM, 0, MAX_PWM);
            rightPWM = constrain(rightPWM, 0, MAX_PWM);
            
            motors_setSpeed(leftPWM, rightPWM);
            break;
        }
        
        case RobotState::ARRIVED: {
            // short delay before next waypoint
            static unsigned long arrivalTime = 0;
            if (arrivalTime == 0) {
                arrivalTime = millis();
            }
            
            if (millis() - arrivalTime > 200) {
                arrivalTime = 0;
                
                if (currentWaypointIndex + 1 < waypointCount) {
                    startWaypoint(currentWaypointIndex + 1);
                } else {
                    currentState = RobotState::IDLE;
                    waypointCount = 0;
                    currentWaypointIndex = 0;
                    Serial.println("[nav] path complete");
                }
            }
            break;
        }
        
        case RobotState::ERROR:
            motors_stop();
            break;
    }
}

// go to single point
void stateMachine_goTo(float x, float y, float speed) {
    waypointQueue[0] = {x, y, speed};
    waypointCount = 1;
    startWaypoint(0);
}

// execute a path
void stateMachine_goToPath(Waypoint* waypoints, int count) {
    if (count <= 0 || count > MAX_WAYPOINTS) {
        Serial.printf("[nav] bad waypoint count: %d\n", count);
        return;
    }
    
    for (int i = 0; i < count; i++) {
        waypointQueue[i] = waypoints[i];
    }
    waypointCount = count;
    
    Serial.printf("[nav] loaded %d waypoints\n", count);
    startWaypoint(0);
}

void stateMachine_stop() {
    motors_stop();
    waypointCount = 0;
    currentWaypointIndex = 0;
    currentState = RobotState::IDLE;
    Serial.println("[nav] stopped");
}

void stateMachine_emergencyStop() {
    motors_emergencyStop();
    waypointCount = 0;
    currentState = RobotState::ERROR;
    Serial.println("[nav] E-STOP!");
}

RobotState stateMachine_getState() {
    return currentState;
}

const char* stateMachine_getStateString() {
    return stateNames[(int)currentState];
}

bool stateMachine_isBusy() {
    return currentState != RobotState::IDLE && currentState != RobotState::ERROR;
}

float stateMachine_getTargetX() { return targetX; }
float stateMachine_getTargetY() { return targetY; }
int stateMachine_getWaypointProgress() { return currentWaypointIndex; }
int stateMachine_getWaypointTotal() { return waypointCount; }
