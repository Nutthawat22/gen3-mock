const express = require('express');
const router = express.Router();
const { getRos } = require('./ros');
const ROSLIB = require('roslib');

// Map Management
router.get('/maps', (req, res) => {
    // Call /hmi_manager/list_maps service
    const ros = getRos();
    if (!ros) return res.status(503).json({ error: 'ROS not connected' });

    const client = new ROSLIB.Service({
        ros: ros,
        name: '/hmi_manager/list_maps',
        serviceType: 'std_srvs/Trigger'
    });

    const request = new ROSLIB.ServiceRequest({});

    client.callService(request, (result) => {
        try {
             // The mock HMI returns JSON string in the 'message' field
             const data = JSON.parse(result.message);
             res.json({ success: true, data: data });
        } catch (e) {
             console.error("Failed to parse ListMaps response:", e);
             res.status(500).json({ error: 'Failed to parse map list response' });
        }
    }, (error) => {
        console.error("Service call failed:", error);
        res.status(500).json({ error: error });
    });
});

// Load Map
router.post('/maps/load', (req, res) => {
    const { mapName, type } = req.body;
    // Call /map_server/load_map or /slam_toolbox/deserialize_map
    res.json({ success: true, message: `Loading ${mapName}` });
});

// Save Map
router.post('/maps/save', (req, res) => {
     const { mapName } = req.body;
     // Call save service
     res.json({ success: true, message: `Saving ${mapName}` });
});

// Robot Control
router.post('/robot/goal', (req, res) => {
    const { pose } = req.body; // Expects geometry_msgs/PoseStamped structure
    const ros = getRos();
     if (!ros) return res.status(503).json({ error: 'ROS not connected' });

    const goalTopic = new ROSLIB.Topic({
        ros: ros,
        name: '/goal_pose',
        messageType: 'geometry_msgs/PoseStamped'
    });

    const msg = new ROSLIB.Message(pose);
    goalTopic.publish(msg);
    res.json({ success: true });
});

router.post('/robot/stop', (req, res) => {
    const ros = getRos();
    if (!ros) return res.status(503).json({ error: 'ROS not connected' });

    const cmdVel = new ROSLIB.Topic({
        ros: ros,
        name: '/cmd_vel',
        messageType: 'geometry_msgs/Twist'
    });

    const msg = new ROSLIB.Message({
        linear: { x: 0, y: 0, z: 0 },
        angular: { x: 0, y: 0, z: 0 }
    });
    cmdVel.publish(msg);
    res.json({ success: true });
});

module.exports = router;
