const ROSLIB = require('roslib');
const WebSocket = require('ws');

let ros = null;

function connectToRos(url) {
    if (!ros) {
        ros = new ROSLIB.Ros({
            // transportLibrary: 'websocket', 
        });

        ros.on('connection', () => {
            console.log('Connected to ROSBridge at ' + url);
            ros.isConnected = true;
        });

        ros.on('error', (error) => {
            if (error.code === 'ECONNREFUSED') {
                console.log('ROS Bridge not found (ECONNREFUSED). Is it running?');
            } else {
                console.error('ROS Bridge Error:', error.message || error);
            }
            ros.isConnected = false;
        });

        ros.on('close', () => {
            console.log('Connection to ROSBridge closed');
            ros.isConnected = false;
            // Reconnect
            setTimeout(() => {
                console.log('Attempting to reconnect to ' + url);
                ros.connect(url);
            }, 5000);
        });
    }

    try {
        ros.connect(url);
    } catch(err) {
        // console.error("Initial connection error:", err); // Suppress verbose initial error
        console.log("Waiting for ROS Bridge...");
    }

    return ros;
}

function getRos() {
    return ros;
}

module.exports = { connectToRos, getRos };
