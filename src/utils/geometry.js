export const calculateAngle = (a, b, c) => {
    const radians = Math.atan2(c.y - b.y, c.x - b.x) - Math.atan2(a.y - b.y, a.x - b.x);
    let angle = Math.abs(radians * 180.0 / Math.PI);
    if (angle > 180.0) angle = 360 - angle;
    return angle;
};

export const checkSquatForm = (landmarks) => {
    if (!landmarks) return { score: 0, feedback: [] };

    // Points
    const leftHip = landmarks[23];
    const rightHip = landmarks[24];
    const leftKnee = landmarks[25];
    const rightKnee = landmarks[26];
    const leftAnkle = landmarks[27];
    const leftShoulder = landmarks[11];

    // Angles
    const kneeAngle = calculateAngle(leftHip, leftKnee, leftAnkle);
    const hipAngle = calculateAngle(leftShoulder, leftHip, leftKnee);

    const errors = [];
    let score = 100;

    // 1. Depth Check
    if (kneeAngle < 70) {
        errors.push("Too deep!");
        score -= 10;
    } else if (kneeAngle > 100 && kneeAngle < 140) {
        // Good descend range
    } else if (kneeAngle > 80 && kneeAngle <= 100) {
        // Perfect depth range
    }

    // 2. Back Check (Hip Hinge)
    if (hipAngle < 60) {
        errors.push("Keep your chest up!");
        score -= 20;
    }

    // 3. Knee Stability (Simple x-axis check)
    if (Math.abs(leftKnee.x - leftAnkle.x) > 0.15) {
        errors.push("Knees caving in");
        score -= 15;
    }

    // Asymmetry is harder to check in 2D side view, assuming front view for specific checks

    return {
        score: Math.max(0, Math.round(score)),
        currentAngle: Math.round(kneeAngle),
        feedback: errors
    };
};
