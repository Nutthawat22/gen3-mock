const express = require('express');
const router = express.Router();
const { getRos } = require('./ros');
const ROSLIB = require('roslib');
const fs = require('fs');
const path = require('path');

const MAPS_DIR = path.join(__dirname, 'maps');

// Ensure maps directory exists
if (!fs.existsSync(MAPS_DIR)) {
    fs.mkdirSync(MAPS_DIR, { recursive: true });
}

// Helper to get map files
const getMapFiles = (mapName) => {
    return {
        yaml: path.join(MAPS_DIR, `${mapName}.yaml`),
        pgm: path.join(MAPS_DIR, `${mapName}.pgm`),
        json: path.join(MAPS_DIR, `${mapName}.json`)
    };
};

// Map Management - List Maps
router.get('/maps', (req, res) => {
    try {
        const files = fs.readdirSync(MAPS_DIR);
        // Filter for .yaml files and remove extension
        const maps = files
            .filter(file => file.endsWith('.yaml'))
            .map(file => file.replace('.yaml', ''));
        
        res.json({ success: true, maps }); // Return array directly in 'maps' property for consistency
    } catch (e) {
        console.error("Failed to list maps:", e);
        res.status(500).json({ error: 'Failed to list maps' });
    }
});

// Load Map
router.post('/maps/load', (req, res) => {
    const { mapName } = req.body;
    if (!mapName) return res.status(400).json({ error: 'Map name required' });

    const files = getMapFiles(mapName);

    try {
        const result = {};

        // 1. Read YAML
        if (fs.existsSync(files.yaml)) {
            result.yaml = fs.readFileSync(files.yaml, 'utf8');
        } else {
            return res.status(404).json({ error: `Map ${mapName}.yaml not found` });
        }

        // 2. Read PGM (if exists and referenced by YAML usually, but we accept it if present)
        // We look for a PGM file with the same name. 
        // Note: Real YAML often points to a different PGM filename. 
        // For this simple mock/editor, we assume convention mapName.pgm
        if (fs.existsSync(files.pgm)) {
            // Read as binary buffer and convert to base64
            const pgmBuffer = fs.readFileSync(files.pgm);
            result.pgm = pgmBuffer.toString('base64');
        }

        // 3. Read JSON (Annotations)
        if (fs.existsSync(files.json)) {
            result.json = fs.readFileSync(files.json, 'utf8');
        }

        res.json({ success: true, data: result });

    } catch (e) {
        console.error(`Failed to load map ${mapName}:`, e);
        res.status(500).json({ error: `Failed to load map: ${e.message}` });
    }
});

// Save Map
router.post('/maps/save', (req, res) => {
    const { mapName, yaml, pgm, json } = req.body;
    
    if (!mapName) return res.status(400).json({ error: 'Map name required' });
    
    const files = getMapFiles(mapName);

    try {
        if (yaml) {
            fs.writeFileSync(files.yaml, yaml);
        }

        if (pgm) {
            // Expect pgm to be base64 string
            const buffer = Buffer.from(pgm, 'base64');
            fs.writeFileSync(files.pgm, buffer);
        }

        if (json) {
            fs.writeFileSync(files.json, typeof json === 'object' ? JSON.stringify(json, null, 2) : json);
        }

        res.json({ 
            success: true, 
            message: `Saved ${mapName}`,
            path: files.yaml 
        });
    } catch (e) {
        console.error(`Failed to save map ${mapName}:`, e);
        res.status(500).json({ error: `Failed to save map: ${e.message}` });
    }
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
