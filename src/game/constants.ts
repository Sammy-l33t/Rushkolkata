export const GAME_CONSTANTS = {
  // Distance (in meters) for zone cycle
  GALI_LENGTH_M: 750,
  BRIDGE_LENGTH_M: 900,
  ZONE_CYCLE_M: 1650,
  TRANSITION_WINDOW_M: 80,

  // Road dimensions (world units = meters)
  GALI_ROAD_WIDTH: 7.4, // 3 tight lanes
  BRIDGE_ROAD_WIDTH: 11.2, // 4 wide lanes

  // Speeds (world units/sec, 1 unit/sec ~ 2.4 km/h displayed)
  BASE_SPEED: 17,
  BOOST_SPEED: 31,
  BRIDGE_SPEED_BONUS: 6,
  BRAKE_SPEED: 9,
  SPEED_DISPLAY_FACTOR: 2.3,

  // Police checkpost speed limit (world units/sec)
  POLICE_SAFE_SPEED: 15.5,
  POLICE_SPEED_LIMIT_KMH: 35,
  CHALLAN_PENALTY_INR: 500,

  // Economy
  BASE_FARE_INR: 30,
  FARE_PER_METER: 0.42,
  HORN_BONUS_INR: 35,
  NEAR_MISS_BONUS_INR: 50,

  // Player handling
  LATERAL_ACCEL: 34,
  LATERAL_DAMPING: 10.5,
  MAX_LATERAL_SPEED: 12.5,
  AUTO_HALF_WIDTH: 0.68,
  AUTO_HALF_LENGTH: 1.35,

  // World streaming
  SEGMENT_LENGTH: 30,
  VISIBLE_SEGMENTS_AHEAD: 10,
  VISIBLE_SEGMENTS_BEHIND: 2,
};
