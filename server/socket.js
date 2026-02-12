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
                    
                    // Always attempt to subscribe. Roslibjs should handle reconnection if the ROS object persists.
                    if (ros) {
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
