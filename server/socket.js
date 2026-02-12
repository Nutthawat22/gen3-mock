const WebSocket = require('ws');
const ROSLIB = require('roslib');

function setupWebSocket(wss, ros) {
    wss.on('connection', (ws) => {
        console.log('Client connected to WebSocket');

        // Forward messages from ROS to this client?
        // Or manage subscriptions per client.
        // For simplicity, let's treat it like a mini-rosbridge: 
        // Client sends { op: 'subscribe', topic: '/odom' }
        // We subscribe to ROS and forward messages.

        const subscriptions = new Set();
        const mockIntervals = new Set();

        ws.on('message', (message) => {
            try {
                const data = JSON.parse(message);
                if (data.op === 'subscribe' && data.topic) {
                    console.log(`Client subscribed to ${data.topic}`);
                    subscriptions.add(data.topic);
                    
                    if (ros && ros.isConnected) {
                        // Real ROS Connection
                        const topicOptions = {
                            ros: ros,
                            name: data.topic
                        };
                        if (data.type) {
                            topicOptions.messageType = data.type;
                        }

                        const listener = new ROSLIB.Topic(topicOptions);
                        
                        listener.subscribe((msg) => {
                             if (ws.readyState === WebSocket.OPEN) {
                                 ws.send(JSON.stringify({
                                     op: 'publish',
                                     topic: data.topic,
                                     msg: msg
                                 }));
                             }
                        });
                    } else {
                        // Fallback Mock Placeholder
                        console.log(`Using Mock Fallback for ${data.topic}`);
                        
                        if (data.topic.endsWith('/odom')) {
                            const interval = setInterval(() => {
                                if (ws.readyState !== WebSocket.OPEN) return;
                                const msg = {
                                    header: { stamp: { sec: Date.now() / 1000, nanosec: 0 }, frame_id: 'odom' },
                                    pose: {
                                        pose: {
                                            position: { x: Math.sin(Date.now() / 2000) * 2, y: Math.cos(Date.now() / 2000) * 2, z: 0 },
                                            orientation: { x: 0, y: 0, z: 0, w: 1 }
                                        }
                                    }
                                };
                                ws.send(JSON.stringify({ op: 'publish', topic: data.topic, msg: msg }));
                            }, 100);
                            mockIntervals.add(interval);
                        } else if (data.topic.endsWith('/scan')) {
                             const interval = setInterval(() => {
                                if (ws.readyState !== WebSocket.OPEN) return;
                                const msg = {
                                    header: { stamp: { sec: Date.now() / 1000, nanosec: 0 }, frame_id: 'base_link' },
                                    angle_min: -3.14, angle_max: 3.14, angle_increment: 0.017,
                                    ranges: new Array(360).fill(0).map(() => 2.0 + Math.random() * 0.5)
                                };
                                ws.send(JSON.stringify({ op: 'publish', topic: data.topic, msg: msg }));
                            }, 200);
                            mockIntervals.add(interval);
                        }
                    }
                }
            } catch (e) {
                console.error('Error parsing message:', e);
            }
        });

        ws.on('close', () => {
            console.log('Client disconnected');
            mockIntervals.forEach(clearInterval);
            mockIntervals.clear();
        });
    });
}

module.exports = { setupWebSocket };
