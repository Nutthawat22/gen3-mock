const WebSocket = require('ws');

const wss = new WebSocket.Server({ port: 9090 });

console.log('Mock ROS Bridge running on ws://localhost:9090');

wss.on('connection', (ws) => {
    console.log('Client connected to Mock Bridge');

    const timers = [];

    ws.on('message', (message) => {
        try {
            const data = JSON.parse(message);
            console.log('Received:', data);

            if (data.op === 'subscribe') {
                console.log(`Subscribing to ${data.topic} (${data.type})`);
                
                if (data.topic === '/odom') {
                    const timer = setInterval(() => {
                        const msg = {
                            header: { stamp: { sec: Date.now() / 1000, nanosec: 0 }, frame_id: 'odom' },
                            pose: {
                                pose: {
                                    position: { x: Math.sin(Date.now() / 1000), y: Math.cos(Date.now() / 1000), z: 0 },
                                    orientation: { x: 0, y: 0, z: 0, w: 1 }
                                }
                            }
                        };
                        ws.send(JSON.stringify({ op: 'publish', topic: data.topic, msg: msg }));
                    }, 100);
                    timers.push(timer);
                }
                else if (data.topic === '/scan') {
                    const timer = setInterval(() => {
                         const msg = {
                            header: { stamp: { sec: Date.now() / 1000, nanosec: 0 }, frame_id: 'base_link' },
                            ranges: new Array(360).fill(2.0 + Math.sin(Date.now()/500))
                        };
                        ws.send(JSON.stringify({ op: 'publish', topic: data.topic, msg: msg }));
                    }, 200);
                    timers.push(timer);
                }
            }
        } catch (e) {
            console.error('Error parsing message:', e);
        }
    });

    ws.on('close', () => {
        console.log('Client disconnected from Mock Bridge');
        timers.forEach(clearInterval);
    });
});
