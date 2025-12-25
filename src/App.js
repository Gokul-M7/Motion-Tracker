import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Pose } from '@mediapipe/pose';
import { Camera, Activity, Volume2, VolumeX, Play, Square, AlertCircle, Calendar, Dumbbell } from 'lucide-react';
import { supabase } from './supabaseClient';
import Login from './components/Login';

// Exercise configurations
const exercises = {
  squat: {
    name: "Squat",
    description: "Lower your body by bending knees to 90 degrees",
    targetAngles: { knee: [70, 110] },
    readyAngle: 160,
    jointType: 'knee',
    instructions: [
      "Stand with feet shoulder-width apart",
      "Keep your back straight throughout",
      "Bend knees to 90 degrees",
      "Push through heels to stand up"
    ],
    feedback: {
      ready: "Stand up straight. Ready to begin",
      starting: "Good! Start bending your knees",
      tooHigh: "Go lower. Bend your knees more",
      almostThere: "Almost there! A bit more",
      perfect: "Perfect! Hold this position",
      tooLow: "Come up a little bit",
      rising: "Good! Now push back up"
    }
  },
  armRaise: {
    name: "Shoulder Flexion",
    description: "Raise arms forward to shoulder height",
    targetAngles: { shoulder: [70, 110] },
    readyAngle: 160,
    jointType: 'shoulder',
    instructions: [
      "Stand with arms at your sides",
      "Keep arms straight",
      "Raise arms forward slowly",
      "Stop at shoulder height"
    ],
    feedback: {
      ready: "Arms down. Ready to start",
      starting: "Good! Start raising your arms",
      tooHigh: "Lower your arms slightly",
      almostThere: "Almost at shoulder height",
      perfect: "Perfect height! Hold it",
      tooLow: "Raise your arms higher"
    }
  },
};

// Calculate angle
const calculateAngle = (a, b, c) => {
  const radians = Math.atan2(c.y - b.y, c.x - b.x) - Math.atan2(a.y - b.y, a.x - b.x);
  let angle = Math.abs(radians * 180.0 / Math.PI);
  if (angle > 180.0) angle = 360 - angle;
  return angle;
};

// Extract all angles using MediaPipe Pose
const extractAngles = (landmarks) => {
  if (!landmarks || landmarks.length < 33) return null;

  return {
    leftKnee: calculateAngle(landmarks[23], landmarks[25], landmarks[27]),
    rightKnee: calculateAngle(landmarks[24], landmarks[26], landmarks[28]),
    leftShoulder: calculateAngle(landmarks[11], landmarks[13], landmarks[15]),
    rightShoulder: calculateAngle(landmarks[12], landmarks[14], landmarks[16]),
    leftElbow: calculateAngle(landmarks[13], landmarks[15], landmarks[17]),
    rightElbow: calculateAngle(landmarks[14], landmarks[16], landmarks[18]),
    leftHip: calculateAngle(landmarks[11], landmarks[23], landmarks[25]),
    rightHip: calculateAngle(landmarks[12], landmarks[24], landmarks[26]),
    torsoAngle: calculateAngle(landmarks[11], landmarks[23], landmarks[25])
  };
};



// MediaPipe Pose Hook with Kemtai-style illuminated skeleton
const useMediaPipePose = (videoRef, canvasRef, isActive, onPoseDetected, formQuality) => {
  const poseRef = useRef(null);
  const [isReady, setIsReady] = useState(false);
  const [error, setError] = useState(null);
  const animationFrameRef = useRef(null);
  const processingRef = useRef(false);
  const lastFrameTimeRef = useRef(0);



  // Keep latest values in refs to avoid re-initializing Pose
  const formQualityRef = useRef(formQuality);
  const onPoseDetectedRef = useRef(onPoseDetected);

  useEffect(() => {
    formQualityRef.current = formQuality;
    onPoseDetectedRef.current = onPoseDetected;
  }, [formQuality, onPoseDetected]);

  useEffect(() => {
    if (!isActive || !videoRef.current || !canvasRef.current) return;

    let isMounted = true;

    const initializePose = async () => {
      try {
        const pose = new Pose({
          locateFile: (file) => {
            return process.env.PUBLIC_URL + `/mediapipe/${file}`;
          }
        });

        pose.setOptions({
          modelComplexity: 1,
          smoothLandmarks: true,
          enableSegmentation: false,
          minDetectionConfidence: 0.7,
          minTrackingConfidence: 0.7
        });

        pose.onResults((results) => {
          if (!isMounted) return;
          console.log('Pose results:', results); // Debug log (check if landmarks exist)

          const canvas = canvasRef.current;
          if (!canvas) return;

          const ctx = canvas.getContext('2d');
          ctx.save();
          ctx.clearRect(0, 0, canvas.width, canvas.height);

          if (results.poseLandmarks) {
            // Determine skeleton color based on form quality

            let skeletonColor;
            const currentQuality = formQualityRef.current; // Use Ref
            if (currentQuality === 'perfect') {
              skeletonColor = '#00FF88'; // Bright green
            } else if (currentQuality === 'good' || currentQuality === 'almost') {
              skeletonColor = '#FFD700'; // Gold/Yellow
            } else if (currentQuality === 'bad') {
              skeletonColor = '#FF3366'; // Bright red
            } else {
              skeletonColor = '#FFFFFF'; // Pure white
            }

            // Custom connections for limbs (excluding face and torso box)
            const LIMB_CONNECTIONS = [
              [11, 13], [13, 15], // Left Arm
              [12, 14], [14, 16], // Right Arm
              [23, 25], [25, 27], // Left Leg
              [24, 26], [26, 28]  // Right Leg
            ];

            const drawDiamondLimb = (start, end, width = 6) => {
              const startX = start.x * canvas.width;
              const startY = start.y * canvas.height;
              const endX = end.x * canvas.width;
              const endY = end.y * canvas.height;

              const dx = endX - startX;
              const dy = endY - startY;
              const length = Math.sqrt(dx * dx + dy * dy);
              if (length === 0) return;

              // Normalized perpendicular vector
              const ux = -dy / length;
              const uy = dx / length;

              // Midpoint
              const midX = (startX + endX) / 2;
              const midY = (startY + endY) / 2;

              // Diamond points: start -> mid+perp -> end -> mid-perp
              ctx.beginPath();
              ctx.moveTo(startX, startY);
              ctx.lineTo(midX + ux * width, midY + uy * width);
              ctx.lineTo(endX, endY);
              ctx.lineTo(midX - ux * width, midY - uy * width);
              ctx.closePath();

              ctx.fillStyle = 'rgba(255, 255, 255, 0.2)'; // Inner fill
              ctx.fill();

              ctx.lineWidth = 2;
              ctx.strokeStyle = skeletonColor;
              ctx.stroke();
            };

            // Draw Standard Limbs
            LIMB_CONNECTIONS.forEach(([i, j]) => {
              const start = results.poseLandmarks[i];
              const end = results.poseLandmarks[j];
              if (start && end) drawDiamondLimb(start, end, 14); // Thicker limbs
            });

            // Calculate and Draw Spine/Torso Structure
            const leftShoulder = results.poseLandmarks[11];
            const rightShoulder = results.poseLandmarks[12];
            const leftHip = results.poseLandmarks[23];
            const rightHip = results.poseLandmarks[24];

            if (leftShoulder && rightShoulder && leftHip && rightHip) {
              const midShoulder = {
                x: (leftShoulder.x + rightShoulder.x) / 2,
                y: (leftShoulder.y + rightShoulder.y) / 2
              };
              const midHip = {
                x: (leftHip.x + rightHip.x) / 2,
                y: (leftHip.y + rightHip.y) / 2
              };

              // Draw Spine
              drawDiamondLimb(midShoulder, midHip, 10);

              // Draw Clavicles
              drawDiamondLimb(leftShoulder, midShoulder, 8);
              drawDiamondLimb(rightShoulder, midShoulder, 8);

              // Draw Pelvis
              drawDiamondLimb(leftHip, midHip, 8);
              drawDiamondLimb(rightHip, midHip, 8);
            }

            // Draw joints (excluding face 0-10)
            results.poseLandmarks.forEach((landmark, index) => {
              if (index < 11) return; // Skip face landmarks

              const x = landmark.x * canvas.width;
              const y = landmark.y * canvas.height;

              // Key joints get larger circles
              const keyJoints = [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];
              const isKeyJoint = keyJoints.includes(index);
              const baseRadius = isKeyJoint ? 8 : 5;

              // Draw core joint
              ctx.beginPath();
              ctx.arc(x, y, baseRadius, 0, 2 * Math.PI);
              ctx.fillStyle = skeletonColor;
              ctx.fill();

              // Add bright center highlight
              ctx.beginPath();
              ctx.arc(x, y, baseRadius * 0.5, 0, 2 * Math.PI);
              ctx.fillStyle = '#FFFFFF';
              ctx.fill();
            });

            const angles = extractAngles(results.poseLandmarks);
            if (angles && onPoseDetectedRef.current) {
              onPoseDetectedRef.current(angles);
            }
          }

          ctx.restore();
          processingRef.current = false;
        });

        poseRef.current = pose;

        // Manual frame processing with throttling
        const processFrame = async () => {
          if (!isMounted || !videoRef.current || !poseRef.current) return;

          const now = Date.now();
          const timeSinceLastFrame = now - lastFrameTimeRef.current;

          // Process at ~30 FPS (every 33ms) to prevent overload
          if (timeSinceLastFrame >= 33) {
            try {
              if (videoRef.current.readyState === videoRef.current.HAVE_ENOUGH_DATA && !processingRef.current) {
                processingRef.current = true;
                lastFrameTimeRef.current = now;
                await poseRef.current.send({ image: videoRef.current });
              }
            } catch (err) {
              console.error('Frame processing error:', err);
              processingRef.current = false;
            }
          }

          animationFrameRef.current = requestAnimationFrame(processFrame);
        };

        // Start processing frames
        console.log('Pose initialized, starting loop...');
        setIsReady(true);
        processFrame();

      } catch (err) {
        console.error('MediaPipe error:', err);
        if (isMounted) {
          setError('Failed to initialize pose tracking. Please refresh.');
        }
      }
    };

    initializePose();

    return () => {
      isMounted = false;
      processingRef.current = false;
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
      if (poseRef.current) {
        try {
          poseRef.current.close();
        } catch (err) {
          console.error('Error closing pose:', err);
        }
      }
    };
    // Removed formQuality and onPoseDetected from dependencies
  }, [isActive, videoRef, canvasRef]);

  return { isReady, error };
};

// Exercise Tracker Component
const ExerciseTracker = ({ exercise, onComplete, voiceEnabled }) => {
  const [reps, setReps] = useState(0);
  const [phase, setPhase] = useState('ready');
  const [formQuality, setFormQuality] = useState('neutral');
  const [feedback, setFeedback] = useState('Position yourself in camera view');
  const [secondaryFeedback, setSecondaryFeedback] = useState('');
  const [accuracy, setAccuracy] = useState(0);
  const [isTracking, setIsTracking] = useState(false);
  const [currentAngle, setCurrentAngle] = useState(0);
  const [progress, setProgress] = useState(0);
  const [poseDetected, setPoseDetected] = useState(true);
  const [duration, setDuration] = useState(0);
  const holdDeviationsRef = useRef([]);

  const videoRef = useRef(null);
  const canvasRef = useRef(null);

  /* 
   * Strict Repetition State Machine
   * Phases: 
   * - READY: Standing straight (or starting position)
   * - DESCENDING: Moving towards target
   * - HOLDING: In target zone, accumulating time
   * - ASCENDING: Moving back to start after successful hold
   */
  const repStateRef = useRef({
    phase: 'ready',
    holdStartTime: 0,
    maxHoldProgress: 0
  });

  const lastFeedbackRef = useRef('');
  const lastSpeakTimeRef = useRef(0);
  const frameCountRef = useRef(0);
  const noPoseCountRef = useRef(0);

  const speak = useCallback((text, priority = 'normal') => {
    if (!voiceEnabled || !('speechSynthesis' in window)) return;

    const now = Date.now();
    const timeSinceLastSpeak = now - lastSpeakTimeRef.current;

    const delays = { high: 0, normal: 800, low: 1500 };
    const delay = delays[priority] || 800;

    if (text !== lastFeedbackRef.current || timeSinceLastSpeak > delay) {
      speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 1.15;
      utterance.pitch = 1.05;
      utterance.volume = 1.0;

      const voices = speechSynthesis.getVoices();
      const preferredVoice = voices.find(v => v.name.includes('Samantha') || v.name.includes('Karen')) || voices[0];
      if (preferredVoice) utterance.voice = preferredVoice;

      speechSynthesis.speak(utterance);
      lastSpeakTimeRef.current = now;
      lastFeedbackRef.current = text;
    }
  }, [voiceEnabled]);

  const handlePoseDetected = useCallback((angles) => {
    frameCountRef.current++;
    noPoseCountRef.current = 0;
    setPoseDetected(prev => {
      if (!prev) return true;
      return prev;
    });

    let jointAngle = 0;
    switch (exercise.jointType) {
      case 'knee':
        jointAngle = Math.min(angles.leftKnee, angles.rightKnee);
        break;
      case 'shoulder':
        jointAngle = Math.max(angles.leftShoulder, angles.rightShoulder);
        break;
      case 'hip':
        jointAngle = Math.min(angles.leftHip, angles.rightHip);
        break;
      default:
    }

    setCurrentAngle(Math.round(jointAngle));

    const targetMax = exercise.targetAngles[exercise.jointType][1];
    const readyAngle = exercise.readyAngle;
    // Removed unused vars: targetMin, REQUIRED_HOLD_TIME, progressVal

    let currentPhase = repStateRef.current.phase;
    let mainFeedback = feedback; // Default to current feedback
    let secondFeedback = secondaryFeedback;
    let quality = formQuality;
    // Removed progressVal = 0;

    // --- State Machine Transitions ---

    // 1. READY PHASE
    if (currentPhase === 'ready') {
      quality = 'neutral';
      mainFeedback = exercise.feedback.ready;
      setProgress(0);

      // Transition to DESCENDING if they start moving significantly
      if (jointAngle < readyAngle - 15) {
        repStateRef.current.phase = 'descending';
        speak(exercise.feedback.starting, 'normal');
      }
    }

    // 2. DESCENDING PHASE
    else if (currentPhase === 'descending') {
      quality = 'neutral';
      mainFeedback = "Go lower...";
      setProgress(0);

      // --- IMMEDIATE REP COUNT ON TARGET REACH ---
      if (jointAngle <= targetMax) {
        setReps(r => r + 1);
        repStateRef.current.phase = 'ascending';
        speak(`Rep ${reps + 1}`, 'high');
        quality = 'perfect'; // Show Green flash
      }
      // If they aborted and went back up
      else if (jointAngle > readyAngle - 5) {
        repStateRef.current.phase = 'ready'; // Reset
      }
    }

    // 3. HOLDING PHASE - DEPRECATED/SKIPPED in this mode
    else if (currentPhase === 'holding') {
      // Should not be reached in direct mode, but fallback just in case
      repStateRef.current.phase = 'ascending';
    }

    else if (currentPhase === 'ascending') {
      quality = 'neutral';
      mainFeedback = "Return to start";

      // SUCCESS CONDITION: Reached top
      if (jointAngle >= readyAngle - 10) {
        repStateRef.current.phase = 'ready';
        speak("And again", 'low');
      }
    }

    // --- Secondary Checks (Form Corrections) ---
    if (exercise.jointType === 'knee') {
      if (angles.torsoAngle < 150) {
        secondFeedback = "Keep back straight";
        if (frameCountRef.current % 45 === 0) speak("Back straight", 'normal');
      } else {
        secondFeedback = "";
      }
    }

    setPhase(repStateRef.current.phase);
    setFeedback(mainFeedback);
    setSecondaryFeedback(secondFeedback);
    setFormQuality(quality);

  }, [exercise, reps, feedback, secondaryFeedback, formQuality, speak]);

  // Force re-render for UI updates in holding phase (since ref doesn't trigger it)
  // We use a simple interval in the main useEffect or rely on new pose frames driving updates


  const { error } = useMediaPipePose(videoRef, canvasRef, isTracking, handlePoseDetected, formQuality);

  useEffect(() => {
    if (!isTracking) return;

    const interval = setInterval(() => {
      noPoseCountRef.current++;
      if (noPoseCountRef.current > 50) {
        // Clear canvas to remove ghost skeleton
        const canvas = canvasRef.current;
        if (canvas) {
          const ctx = canvas.getContext('2d');
          ctx.clearRect(0, 0, canvas.width, canvas.height);
        }

        setPoseDetected(prev => {
          if (prev) return false;
          return prev;
        });
      }
    }, 100);

    const timer = setInterval(() => {
      setDuration(d => d + 1);
    }, 1000);

    return () => {
      clearInterval(interval);
      clearInterval(timer);
    };
  }, [isTracking]);

  const startTracking = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: 640,
          height: 480,
          facingMode: 'user'
        }
      });

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }

      setIsTracking(true);
      speak('Starting exercise. Position yourself so I can see your full body. Stand 6 to 8 feet from the camera', 'high');
      setFeedback('Initializing camera...');
    } catch (err) {
      console.error('Camera error:', err);
      setFeedback('❌ Camera access denied');
      speak('Camera access denied');
    }
  };

  const stopTracking = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      videoRef.current.srcObject.getTracks().forEach(track => track.stop());
    }

    speechSynthesis.cancel();
    setIsTracking(false);

    const avgAccuracy = accuracy.length > 0
      ? (accuracy.reduce((a, b) => a + b, 0) / accuracy.length).toFixed(1)
      : 0;

    speak(`Workout complete. You completed ${reps} repetitions. Great job!`, 'high');

    setTimeout(() => {
      onComplete({
        reps,
        avgAccuracy,
        exercise: exercise.name,
        date: new Date().toISOString(),
        duration // Pass duration in seconds
      });
    }, 2000);
  };

  return (
    <div className="exercise-tracker">


      <div className="video-section">
        <div className="video-container">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="video-feed"
          />
          <canvas
            ref={canvasRef}
            width="640"
            height="480"
            className="pose-canvas"
          />

          {!isTracking && (
            <div className="video-placeholder">
              <Camera size={64} />
              <p>Click Start to begin</p>
              <small>Stand 6-8 feet from camera</small>
            </div>
          )}

          {error && (
            <div className="error-overlay">
              <AlertCircle size={32} />
              <p>{error}</p>
              <small>Please refresh the page</small>
            </div>
          )}

          {isTracking && !poseDetected && (
            <div className="warning-overlay">
              <AlertCircle size={32} />
              <p>⚠️ No pose detected</p>
              <small>Step back and ensure your full body is visible</small>
            </div>
          )}

          {isTracking && (
            <>
              <div className="skeleton-legend">
                <div className="legend-title">Form Quality</div>
                <div className="legend-item">
                  <div className="legend-dot" style={{ background: '#00FF88', boxShadow: '0 0 12px #00FF88' }}></div>
                  <span>Perfect</span>
                </div>
                <div className="legend-item">
                  <div className="legend-dot" style={{ background: '#FFD700', boxShadow: '0 0 12px #FFD700' }}></div>
                  <span>Good</span>
                </div>
                <div className="legend-item">
                  <div className="legend-dot" style={{ background: '#FF3366', boxShadow: '0 0 12px #FF3366' }}></div>
                  <span>Incorrect</span>
                </div>
                <div className="legend-item">
                  <div className="legend-dot" style={{ background: '#FFFFFF', boxShadow: '0 0 12px #FFFFFF' }}></div>
                  <span>Neutral</span>
                </div>
              </div>

              <div className="feedback-overlay">
                <div className={`feedback-main phase-${phase}`}>
                  {feedback}
                </div>
                {secondaryFeedback && (
                  <div className="feedback-secondary">
                    {secondaryFeedback}
                  </div>
                )}
              </div>

              <div className="angle-indicator">
                <div className="angle-circle">
                  <span className="angle-value">{currentAngle}°</span>
                </div>
              </div>

              {progress > 0 && progress < 100 && (
                <div className="progress-overlay">
                  <div className="progress-bar-container">
                    <div
                      className="progress-bar-fill"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                  <div className="progress-text">{progress}%</div>
                </div>
              )}


            </>
          )}
        </div>

        <div className="live-stats-row">
          <div className="stat-box-live">
            <div className="stat-label">Reps</div>
            <div className="stat-value-live">{reps}</div>
          </div>
          <div className="stat-box-live">
            <div className="stat-label">Time</div>
            <div className="stat-value-live">
              {Math.floor(duration / 60)}:{(duration % 60).toString().padStart(2, '0')}
            </div>
          </div>
        </div>
      </div>

      <div className="exercise-info">
        <h2>{exercise.name}</h2>
        <p className="description">{exercise.description}</p>

        <div className="instructions-box">
          <h4>📋 Instructions</h4>
          <ol>
            {exercise.instructions.map((inst, i) => (
              <li key={i}>{inst}</li>
            ))}
          </ol>
        </div>

        <div className="target-box">
          <h4>🎯 Target Range</h4>
          <div className="target-value">
            {exercise.targetAngles[exercise.jointType][0]}° -
            {exercise.targetAngles[exercise.jointType][1]}°
          </div>
        </div>

        <div className="controls-box">
          {!isTracking ? (
            <button className="btn-start" onClick={startTracking}>
              <Play size={24} />
              Start Exercise
            </button>
          ) : (
            <button className="btn-stop" onClick={stopTracking}>
              <Square size={24} />
              Stop & Save
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

// Dashboard Component
const Dashboard = ({ sessions }) => {
  const totalReps = sessions.reduce((sum, s) => sum + s.reps, 0);

  return (
    <div className="dashboard" style={{ padding: '40px 60px', background: '#F5F7FA', minHeight: 'calc(100vh - 80px)' }}>
      <h2 style={{ fontSize: '36px', fontWeight: '900', color: '#1a1a1a', marginBottom: '40px' }}>Your Progress</h2>

      <div className="stats-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '30px', marginBottom: '60px' }}>
        {/* Total Sessions */}
        <div className="stat-card-dash" style={{ background: 'white', padding: '30px', borderRadius: '20px', boxShadow: '0 10px 30px rgba(0,0,0,0.05)', display: 'flex', alignItems: 'center', gap: '20px' }}>
          <div style={{ background: '#E6F0FF', padding: '16px', borderRadius: '16px', color: '#0066FF' }}>
            <Calendar size={32} />
          </div>
          <div>
            <div style={{ fontSize: '36px', fontWeight: '900', color: '#1a1a1a' }}>{sessions.length}</div>
            <div style={{ fontSize: '12px', fontWeight: '700', color: '#888', letterSpacing: '1px' }}>TOTAL SESSIONS</div>
          </div>
        </div>

        {/* Total Reps */}
        <div className="stat-card-dash" style={{ background: 'white', padding: '30px', borderRadius: '20px', boxShadow: '0 10px 30px rgba(0,0,0,0.05)', display: 'flex', alignItems: 'center', gap: '20px' }}>
          <div style={{ background: '#FFF0E6', padding: '16px', borderRadius: '16px', color: '#FF4D00' }}>
            <Dumbbell size={32} />
          </div>
          <div>
            <div style={{ fontSize: '36px', fontWeight: '900', color: '#1a1a1a' }}>{totalReps}</div>
            <div style={{ fontSize: '12px', fontWeight: '700', color: '#888', letterSpacing: '1px' }}>TOTAL REPS</div>
          </div>
        </div>
      </div>

      <div className="session-history" style={{ marginTop: '40px' }}>
        <h3 style={{ fontSize: '24px', fontWeight: 'bold', color: '#1a1a1a', marginBottom: '20px' }}>Recent Workouts</h3>

        {sessions.length > 0 ? (
          <div className="history-list" style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
            {[...sessions].reverse().map((session, index) => {
              const dateObj = new Date(session.date);
              const dateStr = dateObj.toLocaleDateString();
              const timeStr = dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
              const durationMins = Math.floor(session.duration / 60);
              const durationSecs = session.duration % 60;

              return (
                <div key={index} style={{
                  background: 'white',
                  padding: '20px',
                  borderRadius: '16px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  boxShadow: '0 4px 12px rgba(0,0,0,0.03)'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
                    <div style={{
                      width: '50px', height: '50px',
                      background: session.exercise === 'Squat' ? '#FFF0E6' : '#E6F0FF',
                      borderRadius: '12px',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      color: session.exercise === 'Squat' ? '#FF4D00' : '#0066FF'
                    }}>
                      {session.exercise === 'Squat' ? <Activity size={24} /> : <Activity size={24} />}
                    </div>
                    <div>
                      <div style={{ fontSize: '18px', fontWeight: 'bold', color: '#1a1a1a' }}>{session.exercise}</div>
                      <div style={{ fontSize: '14px', color: '#888' }}>{dateStr} • {timeStr}</div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '40px', alignItems: 'center' }}>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: '12px', fontWeight: 'bold', color: '#888', letterSpacing: '1px' }}>DURATION</div>
                      <div style={{ fontSize: '16px', fontWeight: 'bold', color: '#1a1a1a' }}>
                        {durationMins}:{durationSecs.toString().padStart(2, '0')}
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: '12px', fontWeight: 'bold', color: '#888', letterSpacing: '1px' }}>REPS</div>
                      <div style={{ fontSize: '24px', fontWeight: '900', color: '#FF4D00' }}>{session.reps}</div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="start-journey-banner" style={{
            background: 'white',
            borderRadius: '24px',
            padding: '60px',
            textAlign: 'center',
            border: '2px dashed #eee',
            boxShadow: '0 10px 40px rgba(0,0,0,0.03)'
          }}>
            <Activity size={48} color="#ccc" style={{ marginBottom: '20px' }} />
            <h3 style={{ fontSize: '24px', fontWeight: 'bold', color: '#1a1a1a', marginBottom: '10px' }}>Start Your Journey</h3>
            <p style={{ color: '#888' }}>Complete your first workout to verify your progress statistics.</p>
          </div>
        )}
      </div>
    </div>
  );
};

// Main App
export default function App() {
  const [view, setView] = useState('home');
  const [selectedExercise, setSelectedExercise] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [session, setSession] = useState(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    const fetchSessions = async () => {
      if (session?.user) {
        const { data, error } = await supabase
          .from('sessions')
          .select('*')
          .eq('user_id', session.user.id);

        if (!error && data) {
          // Sort by date manually if needed, or rely on order
          setSessions(data);
        }
      }
    };
    fetchSessions();
  }, [session]);



  useEffect(() => {
    const loadScript = (src) => {
      return new Promise((resolve, reject) => {
        if (document.querySelector(`script[src="${src}"]`)) {
          resolve();
          return;
        }

        const script = document.createElement('script');
        script.src = src;
        script.crossOrigin = 'anonymous';
        script.onload = resolve;
        script.onerror = reject;
        document.body.appendChild(script);
      });
    };

    const loadMediaPipe = async () => {
      try {
        await loadScript('https://cdn.jsdelivr.net/npm/@mediapipe/drawing_utils/drawing_utils.js');
        await loadScript('https://cdn.jsdelivr.net/npm/@mediapipe/pose/pose.js');
        console.log('MediaPipe loaded successfully');
      } catch (error) {
        console.error('Failed to load MediaPipe:', error);
      }
    };

    loadMediaPipe();
  }, []);

  if (!session) return <Login />;

  const handleExerciseComplete = async (sessionData) => {
    const newSession = { ...sessionData, id: Date.now(), user_id: session.user.id };

    // Optimistic update
    setSessions(prev => [...prev, newSession]);

    // Save to Supabase
    const { error } = await supabase.from('sessions').insert([
      {
        user_id: session.user.id,
        exercise: sessionData.exercise,
        reps: sessionData.reps,
        duration: sessionData.duration,
        accuracy: sessionData.avgAccuracy,
        created_at: sessionData.date
      }
    ]);

    if (error) {
      console.error('Error saving session:', error);
    }

    setView('dashboard');
    setSelectedExercise(null);
  };

  const startExercise = (exerciseKey) => {
    setSelectedExercise(exercises[exerciseKey]);
    setView('exercise');
  };

  return (
    <div className="app">
      <nav className="navbar" style={{ padding: '20px 40px', background: 'transparent', boxShadow: 'none' }}>
        <div className="nav-brand" style={{ fontSize: '24px', fontWeight: '900', letterSpacing: '1px', color: '#000000' }}>
          REHAB MOTION TRACKER
        </div>
        <div className="nav-links">
          <button
            className={view === 'home' ? 'active' : ''}
            onClick={() => { setView('home'); setSelectedExercise(null); }}
            style={{ color: '#ff4d00', fontWeight: 'bold' }}
          >
            Home
          </button>
          <button
            className={view === 'dashboard' ? 'active' : ''}
            onClick={() => { setView('dashboard'); setSelectedExercise(null); }}
            style={{ fontWeight: 'bold' }}
          >
            Dashboard
          </button>
          <button
            onClick={() => setVoiceEnabled(!voiceEnabled)}
            className={voiceEnabled ? 'voice-active' : ''}
            style={{ color: '#ff4d00' }}
          >
            {voiceEnabled ? <Volume2 size={24} /> : <VolumeX size={24} />}
          </button>
          <button
            onClick={() => supabase.auth.signOut()}
            style={{ fontWeight: 'bold', color: '#666', fontSize: '14px' }}
          >
            Sign Out
          </button>
        </div>
      </nav>

      <main className="main-content">
        {view === 'home' && (
          <div className="home-container">
            {/* Hero Section */}
            <div className="home-landing" style={{ display: 'flex', alignItems: 'center', height: 'calc(100vh - 80px)', padding: '0 60px', background: '#F5F7FA' }}>
              <div className="hero-content" style={{ flex: 1, paddingRight: '40px' }}>
                <h1 style={{ fontSize: '72px', lineHeight: '1.1', fontWeight: '900', color: '#1a1a1a', marginBottom: '20px' }}>
                  TRANSFORM A <br />
                  <span style={{ color: '#ff4d00' }}>BODY</span> <br />
                  THAT YOU LOVE
                </h1>

                <p style={{ fontSize: '18px', color: '#666', marginBottom: '40px', maxWidth: '450px', lineHeight: '1.6' }}>
                  Advanced AI motion tracking to perfect your form. Get real-time
                  feedback on your squats and exercises without any equipment.
                </p>

                {/* Stats Row */}
                <div className="landing-stats" style={{ display: 'flex', gap: '60px', marginBottom: '50px' }}>
                  <div>
                    <div style={{ fontSize: '32px', fontWeight: 'bold', color: '#1a1a1a' }}>{sessions.length}</div>
                    <div style={{ fontSize: '12px', color: '#888', letterSpacing: '1px', fontWeight: '600' }}>SESSIONS</div>
                  </div>
                  <div>
                    <div style={{ fontSize: '32px', fontWeight: 'bold', color: '#1a1a1a' }}>{sessions.reduce((s, se) => s + se.reps, 0)}</div>
                    <div style={{ fontSize: '12px', color: '#888', letterSpacing: '1px', fontWeight: '600' }}>TOTAL REPS</div>
                  </div>
                </div>

                <div className="cta-container">
                  <button
                    onClick={() => document.getElementById('exercises').scrollIntoView({ behavior: 'smooth' })}
                    style={{
                      padding: '16px 32px',
                      background: '#FF4D00',
                      color: 'white',
                      border: 'none',
                      borderRadius: '8px',
                      fontWeight: 'bold',
                      fontSize: '16px',
                      cursor: 'pointer',
                      boxShadow: '0 10px 20px rgba(255, 77, 0, 0.3)'
                    }}
                  >
                    Start Training Now ↓
                  </button>
                </div>
              </div>

              {/* Right Image */}
              <div className="hero-image" style={{ flex: 1, height: '80%', position: 'relative' }}>
                <img
                  src="/landing_page_hero_squat.png"
                  alt="Fitness Training"
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    borderRadius: '24px',
                    boxShadow: '0 20px 40px rgba(0,0,0,0.1)'
                  }}
                  onError={(e) => { e.target.style.display = 'none'; }}
                />
                <div style={{
                  position: 'absolute', top: 0, left: 0, width: '100%', height: '100%',
                  background: 'linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%)',
                  zIndex: -1, borderRadius: '24px', display: 'flex', alignItems: 'center', justifyContent: 'center'
                }}>
                  <Activity size={100} color="#ddd" />
                </div>
              </div>
            </div>

            {/* Select Exercise Section */}
            <div id="exercises" style={{ padding: '80px 60px', background: 'white' }}>
              <div style={{ textAlign: 'center', marginBottom: '50px' }}>
                <h2 style={{ fontSize: '42px', fontWeight: '900', color: '#1a1a1a', marginBottom: '10px' }}>SELECT YOUR EXERCISE</h2>
                <p style={{ color: '#888', fontSize: '18px' }}>Choose an exercise to start tracking your form</p>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '40px', maxWidth: '1200px', margin: '0 auto' }}>
                {Object.keys(exercises).map(key => (
                  <div
                    key={key}
                    onClick={() => startExercise(key)}
                    style={{
                      background: '#F5F7FA',
                      padding: '40px',
                      borderRadius: '24px',
                      cursor: 'pointer',
                      transition: 'transform 0.2s',
                      border: '1px solid #eee'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.transform = 'translateY(-5px)'}
                    onMouseLeave={(e) => e.currentTarget.style.transform = 'translateY(0)'}
                  >
                    <div style={{
                      width: '60px', height: '60px', background: 'white', borderRadius: '50%',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      color: '#FF4D00', marginBottom: '20px', boxShadow: '0 4px 12px rgba(0,0,0,0.05)'
                    }}>
                      <Activity size={28} />
                    </div>
                    <h3 style={{ fontSize: '24px', fontWeight: 'bold', color: '#1a1a1a', marginBottom: '10px' }}>{exercises[key].name}</h3>
                    <p style={{ color: '#666', marginBottom: '30px', lineHeight: '1.5' }}>{exercises[key].description}</p>
                    <div style={{ color: '#1a1a1a', fontWeight: 'bold', fontSize: '14px', letterSpacing: '1px' }}>START TRAINING &gt;</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {view === 'exercise' && selectedExercise && (
          <ExerciseTracker
            exercise={selectedExercise}
            onComplete={handleExerciseComplete}
            voiceEnabled={voiceEnabled}
          />
        )}

        {view === 'dashboard' && <Dashboard sessions={sessions} />}
      </main>

      <style jsx>{`
        * { margin: 0; padding: 0; box-sizing: border-box; }

        .app {
          min-height: 100vh;
          background: #F5F7FA;
          font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        }

        .navbar {
          background: rgba(255, 255, 255, 0.98);
          backdrop-filter: blur(10px);
          padding: 1rem 2rem;
          display: flex;
          justify-content: space-between;
          align-items: center;
          box-shadow: 0 2px 15px rgba(0, 0, 0, 0.1);
          position: sticky;
          top: 0;
          z-index: 100;
        }

        .nav-brand {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          font-size: 1.5rem;
          font-weight: 700;
          color: #667eea;
        }

        .nav-links {
          display: flex;
          gap: 0.5rem;
        }

        .nav-links button {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          padding: 0.75rem 1.5rem;
          border: none;
          background: transparent;
          color: #64748b;
          border-radius: 8px;
          cursor: pointer;
          transition: all 0.2s;
          font-size: 1rem;
          font-weight: 500;
        }

        .nav-links button:hover, .nav-links button.active {
          background: #667eea;
          color: white;
        }

        .nav-links button.voice-active {
          background: #10b981;
          color: white;
        }

        .main-content {
          max-width: 1400px;
          margin: 0 auto;
          padding: 2rem;
        }

        .hero {
          text-align: center;
          color: white;
          margin-bottom: 2rem;
        }

        .hero h1 {
          font-size: 2.5rem;
          margin-bottom: 0.5rem;
          font-weight: 700;
        }

        .hero p {
          font-size: 1.1rem;
          opacity: 0.95;
        }

        .exercise-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
          gap: 1.5rem;
          margin-bottom: 2rem;
        }

        .exercise-card {
          background: white;
          border-radius: 16px;
          padding: 2rem;
          cursor: pointer;
          transition: all 0.3s;
          box-shadow: 0 4px 20px rgba(0, 0, 0, 0.1);
        }

        .exercise-card:hover {
          transform: translateY(-5px);
          box-shadow: 0 8px 30px rgba(0, 0, 0, 0.15);
        }

        .exercise-icon {
          width: 80px;
          height: 80px;
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          border-radius: 16px;
          display: flex;
          align-items: center;
          justify-content: center;
          color: white;
          margin-bottom: 1rem;
        }

        .exercise-card h3 {
          font-size: 1.5rem;
          margin-bottom: 0.5rem;
          color: #1e293b;
        }

        .exercise-card p {
          color: #64748b;
          margin-bottom: 1.5rem;
          line-height: 1.6;
        }

        .btn-card {
          background: transparent;
          border: 2px solid #667eea;
          color: #667eea;
          padding: 0.75rem 1.5rem;
          border-radius: 8px;
          cursor: pointer;
          font-weight: 600;
          transition: all 0.3s;
          width: 100%;
        }

        .btn-card:hover {
          background: #667eea;
          color: white;
        }

        .quick-stats {
          background: rgba(255, 255, 255, 0.95);
          padding: 2rem;
          border-radius: 16px;
          box-shadow: 0 4px 20px rgba(0, 0, 0, 0.1);
        }

        .quick-stats h3 {
          color: #1e293b;
          margin-bottom: 1.5rem;
        }

        .stats-row-home {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 1rem;
        }

        .stat-home {
          background: #f8fafc;
          padding: 1.5rem;
          border-radius: 12px;
          text-align: center;
          display: flex;
          flex-direction: column;
          gap: 0.5rem;
        }

        .stat-home strong {
          font-size: 2rem;
          color: #667eea;
        }

        .stat-home span {
          color: #64748b;
          font-size: 0.875rem;
        }

        .exercise-tracker {
          background: white;
          border-radius: 16px;
          padding: 2rem;
          box-shadow: 0 4px 20px rgba(0, 0, 0, 0.1);
          display: grid;
          grid-template-columns: 1.5fr 1fr;
          gap: 2rem;
        }

        .video-section {
          display: flex;
          flex-direction: column;
          gap: 1rem;
        }

        .video-container {
          position: relative;
          width: 100%;
          aspect-ratio: 4/3;
          border-radius: 16px;
          overflow: hidden;
          background: #000;
        }

        .video-feed, .pose-canvas {
          position: absolute;
          top: 0;
          left: 0;
          width: 100%;
          height: 100%;
          object-fit: cover;
        }

        .pose-canvas {
          pointer-events: none;
          z-index: 2;
          opacity: 1;
        }

        .video-placeholder {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          height: 100%;
          color: #94a3b8;
          text-align: center;
          padding: 2rem;
        }

        .video-placeholder svg {
          margin-bottom: 1rem;
          opacity: 0.6;
        }

        .video-placeholder small {
          opacity: 0.8;
          margin-top: 0.5rem;
        }

        .skeleton-legend {
          position: absolute;
          top: 1rem;
          right: 1rem;
          background: rgba(0, 0, 0, 0.85);
          backdrop-filter: blur(10px);
          padding: 0.75rem;
          border-radius: 12px;
          z-index: 3;
          display: flex;
          flex-direction: column;
          gap: 0.5rem;
          border: 2px solid rgba(255, 255, 255, 0.3);
        }

        .legend-title {
          color: white;
          font-size: 0.875rem;
          font-weight: 700;
          margin-bottom: 0.25rem;
          text-align: center;
          text-transform: uppercase;
          letter-spacing: 0.5px;
        }

        .legend-item {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          color: white;
          font-size: 0.75rem;
          font-weight: 600;
        }

        .legend-dot {
          width: 14px;
          height: 14px;
          border-radius: 50%;
          border: 2px solid white;
        }

        .error-overlay {
          position: absolute;
          top: 50%;
          left: 50%;
          transform: translate(-50%, -50%);
          background: rgba(239, 68, 68, 0.95);
          color: white;
          padding: 1.5rem 2rem;
          border-radius: 12px;
          text-align: center;
          z-index: 10;
        }

        .warning-overlay {
          position: absolute;
          top: 50%;
          left: 50%;
          transform: translate(-50%, -50%);
          background: rgba(245, 158, 11, 0.95);
          color: white;
          padding: 1.5rem 2rem;
          border-radius: 12px;
          text-align: center;
          z-index: 10;
          animation: pulse 1.5s ease-in-out infinite;
        }

        @keyframes pulse {
          0%, 100% { opacity: 0.95; }
          50% { opacity: 0.7; }
        }

        .feedback-overlay {
          position: absolute;
          top: 1rem;
          left: 1rem;
          right: 1rem;
          z-index: 5;
          display: flex;
          flex-direction: column;
          gap: 0.5rem;
        }

        .feedback-main {
          background: rgba(0, 0, 0, 0.85);
          backdrop-filter: blur(10px);
          color: white;
          padding: 1rem 1.5rem;
          border-radius: 12px;
          font-size: 1.25rem;
          font-weight: 600;
          text-align: center;
          border-left: 4px solid #667eea;
          animation: slideIn 0.3s ease;
        }

        .feedback-main.phase-perfect, .feedback-main.phase-holding {
          border-left-color: #10b981;
          background: rgba(16, 185, 129, 0.25);
        }

        .feedback-main.phase-almost, .feedback-main.phase-descending, .feedback-main.phase-ascending {
          border-left-color: #f59e0b;
          background: rgba(245, 158, 11, 0.25);
        }

        .feedback-main.phase-too_low {
          border-left-color: #ef4444;
          background: rgba(239, 68, 68, 0.25);
        }

        .feedback-secondary {
          background: rgba(0, 0, 0, 0.7);
          backdrop-filter: blur(10px);
          color: white;
          padding: 0.75rem 1rem;
          border-radius: 8px;
          font-size: 1rem;
          text-align: center;
          animation: slideIn 0.3s ease;
        }

        @keyframes slideIn {
          from {
            opacity: 0;
            transform: translateY(-10px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        .angle-indicator {
          position: absolute;
          bottom: 1rem;
          right: 1rem;
          z-index: 5;
        }

        .angle-circle {
          width: 80px;
          height: 80px;
          background: rgba(0, 0, 0, 0.85);
          backdrop-filter: blur(10px);
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          border: 3px solid #667eea;
        }

        .angle-value {
          color: white;
          font-size: 1.5rem;
          font-weight: 700;
        }

        .progress-overlay {
          position: absolute;
          bottom: 1rem;
          left: 1rem;
          right: 100px;
          z-index: 5;
          display: flex;
          align-items: center;
          gap: 0.75rem;
        }

        .progress-bar-container {
          flex: 1;
          height: 12px;
          background: rgba(0, 0, 0, 0.5);
          backdrop-filter: blur(10px);
          border-radius: 6px;
          overflow: hidden;
        }

        .progress-bar-fill {
          height: 100%;
          background: linear-gradient(90deg, #667eea 0%, #10b981 100%);
          border-radius: 6px;
          transition: width 0.3s ease;
        }

        .progress-text {
          color: white;
          font-weight: 700;
          font-size: 1rem;
          background: rgba(0, 0, 0, 0.85);
          padding: 0.5rem 1rem;
          border-radius: 8px;
          min-width: 60px;
          text-align: center;
        }

        .live-stats-row {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 1rem;
        }

        .stat-box-live {
          background: #f8fafc;
          padding: 1rem;
          border-radius: 12px;
          text-align: center;
        }

        .stat-label {
          color: #64748b;
          font-size: 0.875rem;
          margin-bottom: 0.5rem;
        }

        .stat-value-live {
          font-size: 2rem;
          font-weight: 700;
          color: #1e293b;
        }

        .stat-value-live.phase-perfect {
          color: #10b981;
        }

        .stat-value-live.phase-almost {
          color: #f59e0b;
        }

        .stat-value-live.phase-too_low {
          color: #ef4444;
        }

        .exercise-info {
          display: flex;
          flex-direction: column;
          gap: 1.5rem;
        }

        .exercise-info h2 {
          font-size: 2rem;
          color: #1e293b;
        }

        .description {
          color: #64748b;
          line-height: 1.6;
        }

        .instructions-box {
          background: #f8fafc;
          padding: 1.5rem;
          border-radius: 12px;
        }

        .instructions-box h4 {
          margin-bottom: 1rem;
          color: #1e293b;
        }

        .instructions-box ol {
          padding-left: 1.5rem;
        }

        .instructions-box li {
          margin-bottom: 0.5rem;
          color: #64748b;
          line-height: 1.6;
        }

        .target-box {
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          padding: 1.5rem;
          border-radius: 12px;
          color: white;
        }

        .target-box h4 {
          margin-bottom: 0.5rem;
        }

        .target-value {
          font-size: 1.5rem;
          font-weight: 700;
        }

        .controls-box {
          margin-top: auto;
        }

        .btn-start {
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          color: white;
          border: none;
          padding: 1rem 2rem;
          border-radius: 12px;
          cursor: pointer;
          font-size: 1.125rem;
          font-weight: 600;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 0.5rem;
          transition: all 0.3s;
          width: 100%;
        }

        .btn-start:hover {
          transform: translateY(-2px);
          box-shadow: 0 8px 20px rgba(102, 126, 234, 0.4);
        }

        .btn-stop {
          background: #ef4444;
          color: white;
          border: none;
          padding: 1rem 2rem;
          border-radius: 12px;
          cursor: pointer;
          font-size: 1.125rem;
          font-weight: 600;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 0.5rem;
          transition: all 0.3s;
          width: 100%;
        }

        .btn-stop:hover {
          background: #dc2626;
        }

        .dashboard {
          background: white;
          border-radius: 16px;
          padding: 2rem;
          box-shadow: 0 4px 20px rgba(0, 0, 0, 0.1);
        }

        .dashboard h2 {
          font-size: 2rem;
          margin-bottom: 2rem;
          color: #1e293b;
        }

        .stats-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
          gap: 1.5rem;
          margin-bottom: 2rem;
        }

        .stat-card-dash {
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          padding: 2rem;
          border-radius: 16px;
          color: white;
          display: flex;
          align-items: center;
          gap: 1rem;
        }

        .stat-big {
          font-size: 2.5rem;
          font-weight: 700;
        }

        .stat-small {
          font-size: 0.875rem;
          opacity: 0.9;
        }

        .chart-section {
          background: #f8fafc;
          padding: 2rem;
          border-radius: 16px;
          margin-bottom: 2rem;
        }

        .chart-section h3 {
          margin-bottom: 1.5rem;
          color: #1e293b;
        }

        .recent-list {
          margin-top: 2rem;
        }

        .recent-list h3 {
          margin-bottom: 1.5rem;
          color: #1e293b;
        }

        .session-row {
          display: flex;
          align-items: center;
          gap: 1rem;
          background: #f8fafc;
          padding: 1rem;
          border-radius: 12px;
          margin-bottom: 0.75rem;
          transition: all 0.3s;
        }

        .session-row:hover {
          background: #e2e8f0;
          transform: translateX(4px);
        }

        .session-info {
          flex: 1;
        }

        .session-name {
          font-weight: 600;
          color: #1e293b;
          margin-bottom: 0.25rem;
        }

        .session-date {
          font-size: 0.875rem;
          color: #64748b;
        }

        .session-badges {
          display: flex;
          gap: 0.5rem;
        }

        .badge {
          background: white;
          padding: 0.5rem 1rem;
          border-radius: 8px;
          font-size: 0.875rem;
          font-weight: 600;
          color: #667eea;
        }

        .empty-state {
          text-align: center;
          padding: 4rem 2rem;
          color: #64748b;
        }

        .empty-state svg {
          margin-bottom: 1rem;
          opacity: 0.5;
        }

        .empty-state h3 {
          margin-bottom: 0.5rem;
          color: #1e293b;
        }

        @media (max-width: 1024px) {
          .exercise-tracker {
            grid-template-columns: 1fr;
          }
        }

        @media (max-width: 768px) {
          .navbar {
            padding: 1rem;
          }

          .nav-brand span {
            display: none;
          }

          .hero h1 {
            font-size: 2rem;
          }

          .exercise-grid {
            grid-template-columns: 1fr;
          }

          .stats-row-home {
            grid-template-columns: 1fr;
          }

          .live-stats-row {
            grid-template-columns: 1fr;
          }
        }
      `}</style>
    </div >
  );
}