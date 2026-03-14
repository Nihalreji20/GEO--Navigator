#ifndef WEBSOCKET_HANDLER_H
#define WEBSOCKET_HANDLER_H

#include <Arduino.h>

// Initialize WebSocket server
void websocket_init();

// Process WebSocket events (call from loop)
void websocket_loop();

// Send telemetry to all connected clients
void websocket_sendTelemetry();

// Get connection status
int websocket_getClientCount();
bool websocket_isConnected();

#endif // WEBSOCKET_HANDLER_H
