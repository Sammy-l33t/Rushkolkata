export const GAME_CONSTANTS = {
  // Route milestones within a 2400m Kolkata Grand Prix loop (meters)
  GALI_END_M: 600,
  APPROACH_END_M: 720,
  BRIDGE_END_M: 1500,
  BRIDGE_DESCENT_END_M: 1620,
  ZONE_CYCLE_M: 2400,

  BRIDGE_SPAWN_M: 760,
  PARK_STREET_SPAWN_M: 1660,
  BRIDGE_DECK_ELEVATION: 6.4,

  // Road dimensions (world units = meters)
  GALI_ROAD_WIDTH: 7.8, // 3-lane gali
  BRIDGE_ROAD_WIDTH: 12.0, // 4-lane bridge deck
  PARK_ROAD_WIDTH: 11.4, // 4-lane neon avenue + tram tracks

  // Speeds (world units/sec)
  BASE_SPEED: 18.5,
  BOOST_SPEED: 34.0,
  BRIDGE_SPEED_BONUS: 5.0,
  BRAKE_SPEED: 9.0,
  SPEED_DISPLAY_FACTOR: 2.35,

  // Police checkpost speed limit
  POLICE_SAFE_SPEED: 16.0,
  POLICE_SPEED_LIMIT_KMH: 38,
  CHALLAN_PENALTY_INR: 500,

  // Economy
  BASE_FARE_INR: 30,
  FARE_PER_METER: 0.45,
  HORN_BONUS_INR: 35,
  NEAR_MISS_BONUS_INR: 45,
  NITRO_COIN_BONUS: 25,

  // Player handling
  LATERAL_ACCEL: 36,
  LATERAL_DAMPING: 10.2,
  MAX_LATERAL_SPEED: 13.5,
  AUTO_HALF_WIDTH: 0.68,
  AUTO_HALF_LENGTH: 1.35,

  // World streaming
  SEGMENT_LENGTH: 30,
  VISIBLE_SEGMENTS_AHEAD: 10,
  VISIBLE_SEGMENTS_BEHIND: 2,
};
