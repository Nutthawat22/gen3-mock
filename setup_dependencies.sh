#!/bin/bash

echo "🚀 Installing ROS Jazzy dependencies..."

# Update package list
sudo apt-get update

# Install TurtleBot3 packages
echo "📦 Installing TurtleBot3..."
sudo apt-get install -y ros-jazzy-turtlebot3
sudo apt-get install -y ros-jazzy-turtlebot3-gazebo

# Install SLAM Toolbox
echo "🗺️  Installing SLAM Toolbox..."
sudo apt-get install -y ros-jazzy-slam-toolbox

# Install Nav2
echo "🧭 Installing Nav2..."
sudo apt-get install -y ros-jazzy-nav2-bringup

# Install Bridges
echo "xB  Installing Bridges..."
sudo apt-get install -y ros-jazzy-rosbridge-server
sudo apt-get install -y ros-jazzy-foxglove-bridge

echo "✅ Dependencies installed!"
