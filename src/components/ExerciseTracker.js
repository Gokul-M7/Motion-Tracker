import React, { useRef, useState, useEffect } from 'react';
import { usePoseDetection } from '../../hooks/usePoseDetection';
import { checkSquatForm } from '../../utils/geometry';
import TrackerCanvas from './TrackerCanvas';
import TrackerOverlay from './TrackerOverlay';

const ExerciseTracker = () => {
    const videoRef = useRef(null);
    const [isTracking, setIsTracking] = useState(false);
    const [landmarks, setLandmarks] = useState(null);
    const [stats, setStats] = useState({ reps: 0, score: 100, feedback: [] });

    // Custom Hook (The "Engine")
    const { isReady, setOnResults } = usePoseDetection(videoRef, isTracking);

    // Rep Counter State
    const repState = useRef({ phase: 'up', lastRepTime: 0 });

    useEffect(() => {
        setOnResults((results) => {
            setLandmarks(results.poseLandmarks);

            if (results.poseLandmarks) {
                const analysis = checkSquatForm(results.poseLandmarks);

                // Rep Counting Logic
                const now = Date.now();
                if (analysis.currentAngle < 7100 && repState.current.phase === 'up') {
                    // Descending logic would go here, simplified for demo
                }

                // Basic Rep Counter (Mock logic for demonstration)
                const angle = analysis.currentAngle;
                if (angle < 90 && repState.current.phase === 'up') {
                    repState.current.phase = 'down';
                } else if (angle > 150 && repState.current.phase === 'down') {
                    repState.current.phase = 'up';
                    setStats(s => ({ ...s, reps: s.reps + 1 }));
                }

                setStats(prev => ({
                    ...prev,
                    score: analysis.score,
                    feedback: analysis.feedback
                }));
            }
        });
    }, [setOnResults]);

    const startSession = async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 1280, height: 720 } });
            if (videoRef.current) videoRef.current.srcObject = stream;
            setIsTracking(true);
        } catch (err) {
            alert("Camera error");
        }
    };

    const stopSession = () => {
        if (videoRef.current?.srcObject) {
            videoRef.current.srcObject.getTracks().forEach(t => t.stop());
        }
        setIsTracking(false);
    };

    return (
        <div className="kemtai-container relative bg-black overflow-hidden h-screen w-screen">
            {/* Background Video Layer */}
            <video
                ref={videoRef}
                autoPlay
                muted
                playsInline
                className="absolute inset-0 w-full h-full object-cover opacity-60"
            />

            {/* Drawing Layer */}
            <TrackerCanvas
                landmarks={landmarks}
                width={window.innerWidth}
                height={window.innerHeight}
            />

            {/* UI Layer */}
            <TrackerOverlay
                reps={stats.reps}
                score={stats.score}
                feedback={stats.feedback}
                isTracking={isTracking}
                onStart={startSession}
                onStop={stopSession}
            />
        </div>
    );
};

export default ExerciseTracker;
