#!/bin/bash

# Source ROS Jazzy
source /opt/ros/jazzy/setup.bash

# Set TurtleBot3 model
export TURTLEBOT3_MODEL=waffle
export GAZEBO_MODEL_PATH=$GAZEBO_MODEL_PATH:/opt/ros/jazzy/share/turtlebot3_gazebo/models

echo "🚀 Starting Gazebo + Nav2 + ROSBridge..."

# 1. Launch Gazebo
echo "📦 Starting Gazebo (House World)..."
ros2 launch turtlebot3_gazebo turtlebot3_house.launch.py > /tmp/gazebo.log 2>&1 &
GAZEBO_PID=$!
sleep 8

# 2. Prepare Map for Nav2
mkdir -p ~/maps
PLACEHOLDER_MAP=~/maps/placeholder.yaml
if [ ! -f $PLACEHOLDER_MAP ]; then
  echo "⚠️ Creating dummy placeholder map..."
  echo "image: placeholder.pgm" > $PLACEHOLDER_MAP
  echo "resolution: 0.05" >> $PLACEHOLDER_MAP
  echo "origin: [0.0, 0.0, 0.0]" >> $PLACEHOLDER_MAP
  echo "negate: 0" >> $PLACEHOLDER_MAP
  echo "occupied_thresh: 0.65" >> $PLACEHOLDER_MAP
  echo "free_thresh: 0.196" >> $PLACEHOLDER_MAP
  
  # create 10x10 white pgm
  printf "P5\n10 10\n255\n" > ~/maps/placeholder.pgm
  dd if=/dev/zero bs=1 count=100 >> ~/maps/placeholder.pgm 2>/dev/null
fi

# 3. Launch Nav2 Bringup
# This starts map_server, amcl, planner, controller, recoveries, bt_navigator
echo "🧭 Starting Nav2 Bringup..."
ros2 launch nav2_bringup bringup_launch.py \
  use_sim_time:=True \
  map:=$PLACEHOLDER_MAP \
  params_file:=/opt/ros/jazzy/share/nav2_bringup/params/nav2_params.yaml \
  > /tmp/nav2.log 2>&1 &
NAV2_PID=$!
sleep 5

# 4. Launch RViz2 (Optional, but good for verifying costmaps)
echo "🖥️  Starting RViz2..."
rviz2 -d $(ros2 pkg prefix nav2_bringup)/share/nav2_bringup/rviz/nav2_default_view.rviz > /tmp/rviz.log 2>&1 &
RVIZ_PID=$!
sleep 2

# 5. Launch ROSBridge
echo "🌉 Starting ROSBridge on port 9090..."
ros2 launch rosbridge_server rosbridge_websocket_launch.xml delay_between_messages:=0.0 > /tmp/rosbridge.log 2>&1 &
ROSBRIDGE_PID=$!

# 6. Mock HMI Manager (for Map Listing)
echo "🎭 Starting Mock HMI Manager for map listing..."
cat > /tmp/mock_hmi.py << 'EOF'
import rclpy
from rclpy.node import Node
from std_srvs.srv import Trigger
import glob
import json
import os

class MockHMIManager(Node):
    def __init__(self):
        super().__init__('hmi_manager')
        # Service name becomes /hmi_manager/list_maps
        self.create_service(Trigger, '~/list_maps', self.list_maps_callback)
        self.get_logger().info('Mock HMI Manager started. Service: /hmi_manager/list_maps')

    def list_maps_callback(self, request, response):
        self.get_logger().info("Received list maps request (MOCK)")
        map_dir = os.path.join(os.path.expanduser("~"), "maps")
        
        if not os.path.exists(map_dir):
            try:
                os.makedirs(map_dir)
            except OSError:
                pass
        
        map_files = glob.glob(os.path.join(map_dir, "*.yaml"))
        map_names = [os.path.basename(f).replace(".yaml", "") for f in map_files]
        
        response.success = True
        response_data = {
            "root": map_dir,
            "maps": map_names
        }
        response.message = json.dumps(response_data)
        return response

def main(args=None):
    rclpy.init(args=args)
    node = MockHMIManager()
    rclpy.spin(node)
    rclpy.shutdown()

if __name__ == '__main__':
    main()
EOF

python3 /tmp/mock_hmi.py > /tmp/mock_hmi.log 2>&1 &
MOCK_PID=$!

echo ""
echo "✅ DEMO RUNNING!"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  Gazebo PID:    $GAZEBO_PID"
echo "  Nav2 PID:      $NAV2_PID"
echo "  RViz2 PID:     $RVIZ_PID"
echo "  ROSBridge PID: $ROSBRIDGE_PID"
echo "  Mock HMI PID:  $MOCK_PID"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo "📍 ROSBridge: ws://localhost:9090"
echo "⚠️  Nav2 Stack initialized with 'placeholder.yaml'"
echo " 👉 Use the UI 'Nav Commands' page to:"
echo "    1. 'Scan' maps"
echo "    2. Select a real map (e.g., 'map_saver_save') & Load"
echo "    3. Send Navigation Goals"
echo ""
echo "🛑 To stop: Press Ctrl+C"

# Keep script running and forward Ctrl+C
trap "echo '🛑 Stopping all...'; kill $GAZEBO_PID $NAV2_PID $RVIZ_PID $ROSBRIDGE_PID $MOCK_PID 2>/dev/null; rm -f /tmp/mock_hmi.py; exit" INT TERM

# Wait for all background processes
wait
