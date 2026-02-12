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
            console.error('Error connecting to ROSBridge:', error);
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
        console.error("Initial connection error:", err);
    }

    return ros;
}

function getRos() {
    return ros;
}

module.exports = { connectToRos, getRos };
