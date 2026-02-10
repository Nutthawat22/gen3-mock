#!/usr/bin/env python3
import rclpy
from rclpy.node import Node
from geometry_msgs.msg import Twist, TwistStamped

class TwistToTwistStamped(Node):
    def __init__(self):
        super().__init__('twist_converter')
        
        # Input: Twist from Nav2 (which enables stable smoothers/controllers)
        self.subscription = self.create_subscription(
            Twist,
            'cmd_vel_nav',
            self.listener_callback,
            10)
            
        # Output: TwistStamped for ros_gz_bridge
        self.publisher = self.create_publisher(TwistStamped, 'cmd_vel', 10)
        
        self.get_logger().info('🔁 Converter Started: /cmd_vel_nav (Twist) -> /cmd_vel (TwistStamped)')

    def listener_callback(self, msg):
        # Create TwistStamped
        stamped_msg = TwistStamped()
        stamped_msg.header.stamp = self.get_clock().now().to_msg()
        stamped_msg.header.frame_id = 'base_link'
        stamped_msg.twist = msg
        
        # Publish
        self.publisher.publish(stamped_msg)
        
        # Log occasionally (every ~50th message to avoid spam)
        # or log non-zero commands to see activity
        if msg.linear.x != 0.0 or msg.angular.z != 0.0:
            self.get_logger().info(f'Forwarding Cmd [vx={msg.linear.x:.2f}, wz={msg.angular.z:.2f}]', throttle_duration_sec=1.0)

def main(args=None):
    rclpy.init(args=args)
    node = TwistToTwistStamped()
    try:
        rclpy.spin(node)
    except KeyboardInterrupt:
        pass
    finally:
        node.destroy_node()
        rclpy.shutdown()

if __name__ == '__main__':
    main()
