const express = require('express');
const cors = require('cors');
const http = require('http');
const WebSocket = require('ws');
const { connectToRos } = require('./ros');
const apiRoutes = require('./api');
const { setupWebSocket } = require('./socket');
require('dotenv').config();

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

const PORT = 3000;
const ROS_URL = process.env.ROS_URL || 'ws://localhost:9090';

// Middleware
app.use(cors());
app.use(express.json());

// Routes
app.use('/api', apiRoutes);

// ROS Connection
const ros = connectToRos(ROS_URL);

// WebSocket Setup
setupWebSocket(wss, ros);

server.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
    console.log(`WebSocket server running on ws://localhost:${PORT}`);
});
