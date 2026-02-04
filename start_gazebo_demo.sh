#!/bin/bash

# Source ROS Jazzy
source /opt/ros/jazzy/setup.bash

# Set TurtleBot3 model
export TURTLEBOT3_MODEL=waffle
export GAZEBO_MODEL_PATH=$GAZEBO_MODEL_PATH:/opt/ros/jazzy/share/turtlebot3_gazebo/models

echo "🚀 Starting Gazebo + SLAM + RViz2 + ROSBridge (NO NAV2)..."

# Create SLAM config file
echo "📝 Creating SLAM configuration..."
cat > /tmp/slam_config.yaml << 'EOF'
slam_toolbox:
  ros__parameters:
    solver_plugin: solver_plugins::CeresSolver
    ceres_linear_solver: SPARSE_NORMAL_CHOLESKY
    ceres_preconditioner: SCHUR_JACOBI
    ceres_trust_strategy: LEVENBERG_MARQUARDT
    ceres_dogleg_type: TRADITIONAL_DOGLEG
    ceres_loss_function: None

    odom_frame: odom
    map_frame: map
    base_frame: base_footprint
    scan_topic: /scan
    use_sim_time: true
    mode: mapping
    
    # Map updates
    map_update_interval: 0.5
    
    # Laser range - IMPORTANT
    max_laser_range: 3.5
    minimum_laser_range: 0.1
    do_clear_in_free_space: true
    
    # Resolution
    resolution: 0.05
    
    # Movement thresholds - VERY LOW for frequent updates
    minimum_time_interval: 0.1
    minimum_travel_distance: 0.05
    minimum_travel_heading: 0.05
    transform_publish_period: 0.02
    
    # Scan processing
    scan_buffer_size: 1
    throttle_scans: 1
    
    # Correlation - faster
    correlation_search_space_dimension: 0.3
    correlation_search_space_resolution: 0.01
    correlation_search_space_smear_deviation: 0.1
    
    # Loop closure
    loop_search_maximum_distance: 3.0
    do_loop_closing: true
    loop_match_minimum_chain_size: 10
    
    # Scan matching
    minimum_angle_penalty: 0.7
    minimum_distance_penalty: 0.3
    use_scan_matching: true
    use_scan_barycenter: true
    link_match_minimum_response_fine: 0.1
    link_scan_maximum_distance: 1.5
    
    # Starting pose
    map_start_pose: [0.0, 0.0, 0.0]
EOF

# 1. Launch Gazebo
echo "📦 Starting Gazebo"
ros2 launch turtlebot3_gazebo turtlebot3_house.launch.py > /tmp/gazebo.log 2>&1 &
GAZEBO_PID=$!
sleep 8

# 2. Launch SLAM Toolbox
mkdir -p ~/maps
echo "📁 Map storage directory: ~/maps"
echo "🗺️  Starting SLAM Toolbox (2 Hz map updates)..."
ros2 launch slam_toolbox online_async_launch.py \
  use_sim_time:=True \
  slam_params_file:=/tmp/slam_config.yaml \
  > /tmp/slam.log 2>&1 &
SLAM_PID=$!
sleep 8

echo "💾 Starting map saver service..."
ros2 run nav2_map_server map_saver_server --ros-args \
  -r __node:=map_saver \
  -p save_map_timeout:=5000.0 \
  > /tmp/map_saver.log 2>&1 &
MAP_SAVER_PID=$!
sleep 2
ros2 lifecycle set /map_saver configure
ros2 lifecycle set /map_saver activate

# Create dummy placeholder map if not exists to prevent map_server crash
mkdir -p ~/maps
if [ ! -f ~/maps/placeholder.yaml ]; then
  echo "⚠️ Creating dummy placeholder map..."
  echo "image: placeholder.pgm" > ~/maps/placeholder.yaml
  echo "resolution: 0.05" >> ~/maps/placeholder.yaml
  echo "origin: [0.0, 0.0, 0.0]" >> ~/maps/placeholder.yaml
  echo "negate: 0" >> ~/maps/placeholder.yaml
  echo "occupied_thresh: 0.65" >> ~/maps/placeholder.yaml
  echo "free_thresh: 0.196" >> ~/maps/placeholder.yaml
  
  # create 10x10 white pgm
  printf "P5\n10 10\n255\n" > ~/maps/placeholder.pgm
  dd if=/dev/zero bs=1 count=100 >> ~/maps/placeholder.pgm 2>/dev/null
fi

echo "🗺️  Starting map server (for loading)..."
ros2 run nav2_map_server map_server --ros-args \
  -r map:=/static_map \
  -p yaml_filename:=/home/nutthawat/maps/placeholder.yaml \
  > /tmp/map_server.log 2>&1 &
MAP_SERVER_PID=$!
sleep 2
ros2 lifecycle set /map_server configure
ros2 lifecycle set /map_server activate


# 3. Nav2 - DISABLED FOR MANUAL CONTROL
# echo "🧭 Starting Nav2..."
# ros2 launch nav2_bringup navigation_launch.py \
#   use_sim_time:=True \
#   > /tmp/nav2.log 2>&1 &
# NAV2_PID=$!
# sleep 10
echo "⚠️  Nav2 DISABLED - Manual control only"

# 4. Launch RViz2 with basic config
echo "🖥️  Starting RViz2..."
rviz2 > /tmp/rviz.log 2>&1 &
RVIZ_PID=$!
sleep 3



echo "🌉 Starting ROSBridge on port 9090..."
ros2 launch rosbridge_server rosbridge_websocket_launch.xml delay_between_messages:=0.0 > /tmp/rosbridge.log 2>&1 &
ROSBRIDGE_PID=$!
sleep 2

# 5. Mock HMI Manager (for Map Listing)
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
sleep 1

echo ""
echo "✅ All systems running!"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  Gazebo PID:   $GAZEBO_PID"
echo "  SLAM PID:     $SLAM_PID"
echo "  RViz2 PID:    $RVIZ_PID"
echo "  ROSBridge PID: $ROSBRIDGE_PID"
echo "  Map Saver PID: $MAP_SAVER_PID"
echo "  Mock HMI PID:  $MOCK_PID"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo "📍 ROSBridge: ws://localhost:9090"
echo "🏠 Using HOUSE world - much more complex!"
echo "🗺️  SLAM updating map at 2 Hz (every 0.5s)"
echo "⚠️  Nav2 is DISABLED - use joystick for manual control"
echo ""
echo "🎮 Control methods:"
echo "   • Web Joystick (TwistStamped)"
echo "   • Keyboard: ros2 run turtlebot3_teleop teleop_keyboard"
echo ""
echo "🔍 View logs:"
echo "   Gazebo:    tail -f /tmp/gazebo.log"
echo "   SLAM:      tail -f /tmp/slam.log"
echo "   RViz2:     tail -f /tmp/rviz.log"
echo "   ROSBridge: tail -f /tmp/rosbridge.log"
echo "   Mock HMI:  tail -f /tmp/mock_hmi.log"
echo ""
echo "💾 To save the map:"
echo "   ros2 run nav2_map_server map_saver_cli -f my_house_map"
echo ""
echo "🛑 To stop all processes:"
echo "   kill $GAZEBO_PID $SLAM_PID $RVIZ_PID $MAP_SAVER_PID $MAP_SERVER_PID $ROSBRIDGE_PID $MOCK_PID"
echo "   OR press Ctrl+C"
echo ""

# Keep script running and forward Ctrl+C
trap "echo '🛑 Stopping all...'; kill $GAZEBO_PID $SLAM_PID $RVIZ_PID $MAP_SAVER_PID $MAP_SERVER_PID $ROSBRIDGE_PID $MOCK_PID 2>/dev/null; rm -f /tmp/slam_config.yaml /tmp/mock_hmi.py; exit" INT TERM

# Wait for all background processes
wait