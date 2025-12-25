import React, { useEffect, useRef } from 'react';

const TrackerCanvas = ({ width = 1280, height = 720, landmarks }) => {
    const canvasRef = useRef(null);
    const glowIntensityRef = useRef(0);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas || !landmarks) {
            // Clear if no landmarks (Ghost fix)
            if (canvas) {
                const ctx = canvas.getContext('2d');
                ctx.clearRect(0, 0, canvas.width, canvas.height);
            }
            return;
        }

        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, width, height);

        // Animation Pulse
        glowIntensityRef.current = (glowIntensityRef.current + 0.05) % (Math.PI * 2);
        const pulse = 0.7 + Math.sin(glowIntensityRef.current) * 0.3;

        // Drawing Helpers
        const drawLine = (start, end, color) => {
            ctx.beginPath();
            ctx.moveTo(start.x * width, start.y * height);
            ctx.lineTo(end.x * width, end.y * height);
            ctx.strokeStyle = color;
            ctx.lineWidth = 4;
            ctx.lineCap = 'round';
            ctx.shadowBlur = 15;
            ctx.shadowColor = color;
            ctx.stroke();

            // Outer glow
            ctx.lineWidth = 8;
            ctx.strokeStyle = color.replace(')', `, ${0.2 * pulse})`).replace('rgb', 'rgba');
            ctx.stroke();
        };

        const drawPoint = (pt, color, size = 6) => {
            const x = pt.x * width;
            const y = pt.y * height;

            ctx.beginPath();
            ctx.arc(x, y, size, 0, 2 * Math.PI);
            ctx.fillStyle = color;
            ctx.shadowBlur = 10;
            ctx.shadowColor = color;
            ctx.fill();

            ctx.beginPath();
            ctx.arc(x, y, size * 0.4, 0, 2 * Math.PI);
            ctx.fillStyle = '#fff';
            ctx.fill();
        };

        // Calculate Spine Points
        const leftShoulder = landmarks[11];
        const rightShoulder = landmarks[12];
        const leftHip = landmarks[23];
        const rightHip = landmarks[24];

        const midShoulder = { x: (leftShoulder.x + rightShoulder.x) / 2, y: (leftShoulder.y + rightShoulder.y) / 2 };
        const midHip = { x: (leftHip.x + rightHip.x) / 2, y: (leftHip.y + rightHip.y) / 2 };
        const neck = { x: midShoulder.x, y: midShoulder.y - 0.05 }; // Approximate neck

        const SKELETON_COLOR = '#ffffff';
        const JOINT_COLOR = '#ffffff';

        // Draw Spine
        drawLine(neck, midShoulder, SKELETON_COLOR);
        drawLine(midShoulder, midHip, SKELETON_COLOR);

        // Draw Clavicles / Pelvis
        drawLine(leftShoulder, midShoulder, SKELETON_COLOR);
        drawLine(rightShoulder, midShoulder, SKELETON_COLOR);
        drawLine(leftHip, midHip, SKELETON_COLOR);
        drawLine(rightHip, midHip, SKELETON_COLOR);

        // Limbs
        const connections = [
            [11, 13], [13, 15], // L Arm
            [12, 14], [14, 16], // R Arm
            [23, 25], [25, 27], // L Leg
            [24, 26], [26, 28]  // R Leg
        ];

        connections.forEach(([i, j]) => {
            drawLine(landmarks[i], landmarks[j], SKELETON_COLOR);
        });

        // Joints (Skip face)
        for (let i = 11; i < 33; i++) {
            drawPoint(landmarks[i], JOINT_COLOR);
        }

    }, [landmarks, width, height]);

    return <canvas ref={canvasRef} width={width} height={height} className="absolute top-0 left-0 w-full h-full pointer-events-none" />;
};

export default TrackerCanvas;
