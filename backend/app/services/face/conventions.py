"""Sign conventions for head pose — which sign means LEFT/RIGHT/UP/DOWN.

Directions are always from the USER's point of view: "turn_left" means the
person turns their head to their own left. Frames are assumed to arrive
UNMIRRORED (exactly as the front camera sees the person; the client must not
flip the canvas even if its preview is mirrored).

If calibration (python -m app.calibrate_pose) shows left and right swapped —
for example because a device delivers mirrored frames — flip the matching
*_YAW_SIGN_USER_LEFT constant from +1 to -1 (or back). Same for pitch.

Landmark source (5-point, image coordinates, x grows rightwards, y downwards):
    yaw_ratio   = (nose_x - eye_mid_x) / inter_eye_distance
    pitch_ratio = (nose_y - eye_mid_y) / (mouth_mid_y - eye_mid_y)
  * A user turning to THEIR left moves their nose toward the IMAGE's right
    (unmirrored), so yaw_ratio grows positive.            -> +1
  * Looking UP pulls the nose tip up toward the eye line, so pitch_ratio
    shrinks below the user's own baseline.               -> -1

Head-pose source (uniface.headpose.HeadPose, 6DRepNet, degrees):
  * uniface 3.7.1 documents "positive yaw = looking right" without saying
    whose right. This takes it as the SUBJECT's right, so user-left is
    negative.                                             -> -1  UNCONFIRMED
  * uniface documents "positive pitch = looking down".   -> -1
  The yaw sign MUST be confirmed on real captures before relying on it.
"""

LANDMARK_YAW_SIGN_USER_LEFT = +1
LANDMARK_PITCH_SIGN_UP = -1

HEADPOSE_YAW_SIGN_USER_LEFT = -1  # unconfirmed — calibrate
HEADPOSE_PITCH_SIGN_UP = -1
