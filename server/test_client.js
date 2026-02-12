const WebSocket = require('ws');

const ws = new WebSocket('ws://localhost:3000');

ws.on('open', () => {
    console.log('Connected to Server');
    // Subscribe to odom
    ws.send(JSON.stringify({
        op: 'subscribe',
        topic: '/odom',
        type: 'nav_msgs/Odometry'
    }));
});

ws.on('message', (data) => {
    console.log('Received from Server:', data.toString());
});

ws.on('error', (err) => {
    console.error('Client Error:', err);
});
