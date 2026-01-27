import type { MapMetadata, Point } from '../types/map-editor.types';

/**
 * Convert World Coordinate (meters) to Pixel Coordinate (canvas)
 * NOTE: ROS Map Origin is usually bottom-left, but Canvas is top-left.
 * The origin in YAML is the *world* coordinate of the bottom-left pixel of the map image.
 */
export function worldToPixel(worldPoint: Point, metadata: MapMetadata): Point {
  // 1. Subtract origin to get relative meters from bottom-left
  const relativeX = worldPoint.x - metadata.origin[0];
  const relativeY = worldPoint.y - metadata.origin[1];

  // 2. Scale by resolution (meters/pixel) to get pixels
  const px = relativeX / metadata.resolution;
  const py = relativeY / metadata.resolution;

  // 3. Flip Y axis for Canvas (Canvas 0,0 is Top-Left)
  // ROS Grid (0,0) is Bottom-Left.
  // So a point at Y meters in ROS is (ImageHeight - py) in Canvas.
  return { 
    x: px, 
    y: metadata.height - py 
  };
}

/**
 * Convert Pixel Coordinate (canvas) to World Coordinate (meters)
 */
export function pixelToWorld(pixelPoint: Point, metadata: MapMetadata): Point {
  // 1. Flip Y axis back
  const py = metadata.height - pixelPoint.y;

  // 2. Scale back to meters
  const relativeX = pixelPoint.x * metadata.resolution;
  const relativeY = py * metadata.resolution;

  // 3. Add origin
  return {
    x: metadata.origin[0] + relativeX,
    y: metadata.origin[1] + relativeY
  };
}

/**
 * Calculate distance between two points
 */
export function distance(p1: Point, p2: Point): number {
  return Math.sqrt(Math.pow(p2.x - p1.x, 2) + Math.pow(p2.y - p1.y, 2));
}

/**
 * Snap point to grid (optional helper)
 */
export function snapToGrid(point: Point, gridSize: number): Point {
  return {
    x: Math.round(point.x / gridSize) * gridSize,
    y: Math.round(point.y / gridSize) * gridSize
  };
}
