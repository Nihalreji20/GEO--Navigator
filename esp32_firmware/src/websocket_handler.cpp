#include "websocket_handler.h"
#include "config.h"
#include "kinematics.h"
#include "state_machine.h"
#include "encoders.h"
#include "imu.h"
#include "motors.h"
#include <WebSocketsServer.h>
#include <ArduinoJson.h>

/*
 * Websocket communication
 * JSON protocol for commands and telemetry
 */

static WebSocketsServer webSocket(WS_PORT);
static int clientCount = 0;

static void parseCommand(uint8_t clientNum, const char* payload) {
    StaticJsonDocument<512> doc;
    DeserializationError error = deserializeJson(doc, payload);
    
    if (error) {
        Serial.printf("[ws] json error: %s\n", error.c_str());
        return;
    }
    
    const char* cmd = doc["cmd"];
    if (!cmd) return;
    
    // GOTO
    if (strcmp(cmd, "GOTO") == 0) {
        float x = doc["target"]["x"] | 0.0f;
        float y = doc["target"]["y"] | 0.0f;
        float speed = doc["speed"] | 0.5f;
        stateMachine_goTo(x, y, speed);
        Serial.printf("[ws] goto (%.2f, %.2f)\n", x, y);
    }
    // STOP
    else if (strcmp(cmd, "STOP") == 0) {
        stateMachine_stop();
    }
    // ESTOP
    else if (strcmp(cmd, "ESTOP") == 0) {
        stateMachine_emergencyStop();
    }
    // RESET
    else if (strcmp(cmd, "RESET") == 0) {
        kinematics_reset();
        stateMachine_stop();
    }
    // PATH - multiple waypoints
    else if (strcmp(cmd, "PATH") == 0) {
        JsonArray waypoints = doc["waypoints"];
        float speed = doc["speed"] | 0.3f;
        
        Waypoint path[MAX_WAYPOINTS];
        int count = 0;
        
        for (JsonObject wp : waypoints) {
            if (count >= MAX_WAYPOINTS) break;
            path[count].x = wp["x"] | 0.0f;
            path[count].y = wp["y"] | 0.0f;
            path[count].speed = speed;
            count++;
        }
        
        if (count > 0) {
            stateMachine_goToPath(path, count);
            Serial.printf("[ws] path with %d waypoints\n", count);
        }
    }
    // SET_POSE
    else if (strcmp(cmd, "SET_POSE") == 0) {
        float x = doc["x"] | 0.0f;
        float y = doc["y"] | 0.0f;
        float theta = doc["theta"] | 0.0f;
        kinematics_setPose(x, y, theta);
    }
    // PING
    else if (strcmp(cmd, "PING") == 0) {
        StaticJsonDocument<64> pong;
        pong["type"] = "PONG";
        pong["time"] = millis();
        String response;
        serializeJson(pong, response);
        webSocket.sendTXT(clientNum, response);
    }
    // calibration commands
    else if (strcmp(cmd, "CALIBRATE_MOTOR") == 0) {
        stateMachine_stop();
        const char* motor = doc["motor"] | "both";
        int16_t pwm = doc["pwm"] | 100;
        
        if (strcmp(motor, "left") == 0) {
            motors_setSpeed(pwm, 0);
        } else if (strcmp(motor, "right") == 0) {
            motors_setSpeed(0, pwm);
        } else {
            motors_setSpeed(pwm, pwm);
        }
    }
    else if (strcmp(cmd, "CALIBRATE_STOP") == 0) {
        motors_stop();
    }
    else if (strcmp(cmd, "RESET_ENCODERS") == 0) {
        encoders_reset();
    }
}

static void webSocketEvent(uint8_t num, WStype_t type, uint8_t* payload, size_t length) {
    switch (type) {
        case WStype_DISCONNECTED:
            clientCount--;
            Serial.printf("[ws] client %u disconnected\n", num);
            break;
            
        case WStype_CONNECTED: {
            IPAddress ip = webSocket.remoteIP(num);
            clientCount++;
            Serial.printf("[ws] client %u connected from %s\n", num, ip.toString().c_str());
            
            // send welcome
            StaticJsonDocument<256> welcome;
            welcome["type"] = "CONNECTED";
            welcome["firmware"] = "GeoNavigator";
            Pose pose = kinematics_getPose();
            welcome["pose"]["x"] = pose.x;
            welcome["pose"]["y"] = pose.y;
            welcome["pose"]["theta"] = pose.theta;
            
            String msg;
            serializeJson(welcome, msg);
            webSocket.sendTXT(num, msg);
            break;
        }
            
        case WStype_TEXT:
            parseCommand(num, (char*)payload);
            break;
            
        default:
            break;
    }
}

void websocket_init() {
    webSocket.begin();
    webSocket.onEvent(webSocketEvent);
    Serial.printf("[ws] started on port %d\n", WS_PORT);
}

void websocket_loop() {
    webSocket.loop();
}

void websocket_sendTelemetry() {
    if (clientCount == 0) return;
    
    StaticJsonDocument<384> doc;
    
    Pose pose = kinematics_getPose();
    doc["status"] = stateMachine_getStateString();
    doc["pose"]["x"] = round(pose.x * 1000) / 1000.0;
    doc["pose"]["y"] = round(pose.y * 1000) / 1000.0;
    doc["pose"]["theta"] = round(pose.theta * 1000) / 1000.0;
    
    doc["velocity"]["linear"] = kinematics_getLinearVelocity();
    doc["velocity"]["angular"] = kinematics_getAngularVelocity();
    
    doc["encoders"]["left"] = encoders_getLeftCount();
    doc["encoders"]["right"] = encoders_getRightCount();
    
    doc["gyro"]["z"] = round(imu_getGyroZ() * 1000) / 1000.0;
    doc["heading"] = round(imu_getHeading() * 180.0 / 3.14159 * 10) / 10.0;
    
    if (stateMachine_isBusy()) {
        doc["target"]["x"] = stateMachine_getTargetX();
        doc["target"]["y"] = stateMachine_getTargetY();
    }
    
    doc["battery"] = 11.5;  // TODO: adc reading
    
    String output;
    serializeJson(doc, output);
    webSocket.broadcastTXT(output);
}

int websocket_getClientCount() {
    return clientCount;
}

bool websocket_isConnected() {
    return clientCount > 0;
}
