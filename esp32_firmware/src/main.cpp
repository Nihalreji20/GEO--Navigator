/*
 * GeoNavigator - Dead reckoning robot
 * 
 * Uses ISM330DHCX gyro + encoders for position tracking
 * Web interface over WiFi AP for control
 * 
 * Hardware: ESP32 + DRV8833 + N20 motors
 * jan 2026
 */

#include <Arduino.h>
#include <WiFi.h>
#include <ESPAsyncWebServer.h>
#include <SPIFFS.h>

#include "config.h"
#include "motors.h"
#include "encoders.h"
#include "imu.h"
#include "kinematics.h"
#include "pid_controller.h"
#include "state_machine.h"
#include "websocket_handler.h"

AsyncWebServer server(HTTP_PORT);

TaskHandle_t physicsTaskHandle = NULL;
TaskHandle_t logicTaskHandle = NULL;

static unsigned long lastTelemetryTime = 0;

// debug - print all the calibration stuff at startup
void printCalibrationInfo() {
    Serial.println("\n--- Robot Parameters ---");
    Serial.printf("Wheel: %.1fmm, Base: %.1fmm\n", WHEEL_DIAMETER_MM, WHEEL_BASE_MM);
    Serial.printf("CPR: %d (m/count: %.7f)\n", ENCODER_CPR, METERS_PER_COUNT);
    Serial.printf("PID rate: %dHz\n", PID_LOOP_HZ);
    // Serial.printf("Dist PID: %.1f/%.1f/%.1f\n", KP_DISTANCE, KI_DISTANCE, KD_DISTANCE);
    Serial.println("------------------------\n");
}

// runs on core 0 - handles all the realtime stuff
// 50hz seemed to work well, tried 100 but the esp couldn't keep up
void physicsTask(void* parameter) {
    TickType_t xLastWakeTime = xTaskGetTickCount();
    const TickType_t xFrequency = pdMS_TO_TICKS(PID_LOOP_PERIOD_MS);
    
    Serial.printf("[physics] running on core 0 @ %dHz\n", PID_LOOP_HZ);
    
    while (true) {
        static unsigned long lastTime = 0;
        unsigned long now = micros();
        float dt = (now - lastTime) / 1000000.0f;
        lastTime = now;
        
        // clamp dt - sometimes it glitches on first run
        if (dt <= 0 || dt > 0.1f) dt = PID_LOOP_PERIOD_MS / 1000.0f;
        
        imu_update();
        kinematics_update(dt);
        stateMachine_update(dt);
        
        vTaskDelayUntil(&xLastWakeTime, xFrequency);
    }
}

// core 1 - websocket stuff, less time critical
void logicTask(void* parameter) {
    Serial.println("[logic] running on core 1");
    
    while (true) {
        websocket_loop();
        
        if (millis() - lastTelemetryTime >= TELEMETRY_PERIOD_MS) {
            websocket_sendTelemetry();
            lastTelemetryTime = millis();
        }
        
        vTaskDelay(pdMS_TO_TICKS(5)); // watchdog
    }
}

void setupWiFiAP() {
    Serial.println("Setting up AP...");
    
    WiFi.mode(WIFI_AP);
    WiFi.softAP(WIFI_AP_SSID, WIFI_AP_PASS, WIFI_CHANNEL);
    
    IPAddress IP = WiFi.softAPIP();
    Serial.printf("SSID: %s @ %s\n", WIFI_AP_SSID, IP.toString().c_str());
}

void setupWebServer() {
    if (!SPIFFS.begin(true)) {
        Serial.println("SPIFFS failed!");
        return;
    }
    
    server.on("/", HTTP_GET, [](AsyncWebServerRequest* request) {
        request->send(SPIFFS, "/index.html", "text/html");
    });
    
    server.serveStatic("/", SPIFFS, "/").setDefaultFile("index.html");
    
    // simple status endpoint for debugging
    server.on("/api/status", HTTP_GET, [](AsyncWebServerRequest* request) {
        Pose pose = kinematics_getPose();
        String json = "{\"status\":\"" + String(stateMachine_getStateString()) + 
                      "\",\"x\":" + String(pose.x, 3) +
                      ",\"y\":" + String(pose.y, 3) +
                      ",\"theta\":" + String(pose.theta, 3) + "}";
        request->send(200, "application/json", json);
    });
    
    server.onNotFound([](AsyncWebServerRequest* request) {
        request->send(404, "text/plain", "Not Found");
    });
    
    server.begin();
    Serial.printf("HTTP on port %d\n", HTTP_PORT);
}

void setup() {
    Serial.begin(115200);
    delay(1000);
    
    Serial.println("\n=== GeoNavigator ===\n");
    
    printCalibrationInfo();
    
    // init hardware
    motors_init();
    encoders_init();
    
    if (!imu_init()) {
        Serial.println("WARNING: IMU failed, continuing anyway");
        // TODO: maybe add a fallback mode?
    }
    
    kinematics_init();
    stateMachine_init();
    
    // networking
    setupWiFiAP();
    setupWebServer();
    websocket_init();
    
    // freertos tasks - physics on core0, logic on core1
    xTaskCreatePinnedToCore(
        physicsTask, "PhysicsTask",
        4096, NULL, 2,  // higher priority
        &physicsTaskHandle, 0
    );
    
    xTaskCreatePinnedToCore(
        logicTask, "LogicTask",
        8192, NULL, 1,  // websocket needs more stack
        &logicTaskHandle, 1
    );
    
    Serial.println("\nReady! Connect to: " WIFI_AP_SSID);
    Serial.printf("Open: http://%s\n\n", WiFi.softAPIP().toString().c_str());
}

void loop() {
    // everything runs in freertos tasks
    vTaskDelay(pdMS_TO_TICKS(1000));
}
