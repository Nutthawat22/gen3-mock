#!/bin/bash

# Source ROS Jazzy
source /opt/ros/jazzy/setup.bash

# Set TurtleBot3 model
export TURTLEBOT3_MODEL=waffle
export RMW_IMPLEMENTATION=rmw_cyclonedds_cpp
export GAZEBO_MODEL_PATH=$GAZEBO_MODEL_PATH:/opt/ros/jazzy/share/turtlebot3_gazebo/models

echo "🚀 Starting Gazebo + SLAM + ROSBridge using Cyclone DDS (For UI Map Collection)..."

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
echo "📦 Starting Gazebo..."
ros2 launch turtlebot3_gazebo turtlebot3_house.launch.py > /tmp/gazebo.log 2>&1 &
GAZEBO_PID=$!
sleep 8

# # 2. Launch SLAM Toolbox
# echo "🗺️  Starting SLAM Toolbox (2 Hz map updates)..."
# ros2 launch slam_toolbox online_async_launch.py \
#   use_sim_time:=True \
#   slam_params_file:=/tmp/slam_config.yaml \
#   > /tmp/slam.log 2>&1 &
# SLAM_PID=$!
# sleep 5

echo "🌉 Starting ROSBridge on port 9090..."
ros2 launch rosbridge_server rosbridge_websocket_launch.xml delay_between_messages:=0.0 > /tmp/rosbridge.log 2>&1 &
ROSBRIDGE_PID=$!
sleep 2

echo ""
echo "✅ All background systems running!"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  Gazebo PID:    $GAZEBO_PID"
echo "  SLAM PID:      $SLAM_PID"
echo "  ROSBridge PID: $ROSBRIDGE_PID"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo "📍 ROSBridge: ws://localhost:9090"
echo "🗺️  SLAM active."
echo "🎮 Control methods:"
echo "   • Web Joystick (TwistStamped)"
echo "   • Keyboard: Open NEW TERMINAL and run:"
echo "     ros2 run turtlebot3_teleop teleop_keyboard"
echo ""
echo "🛑 To stop all processes:"
echo "   kill $GAZEBO_PID $SLAM_PID $ROSBRIDGE_PID"
echo "   OR press Ctrl+C"
echo ""

# Cleanup function
cleanup() {
    echo ""
    echo "🛑 Stopping all..."
    kill $GAZEBO_PID $SLAM_PID $ROSBRIDGE_PID 2>/dev/null
    rm -f /tmp/slam_config.yaml
    exit
}

# Trap Ctrl+C (SIGINT) and exit
trap cleanup INT TERM

# Wait for all background processes
wait