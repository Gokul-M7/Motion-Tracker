import { useRef, useEffect, useState } from 'react';
import { Pose } from '@mediapipe/pose';

/**
 * Robust MediaPipe Pose Hook
 * - Uses local assets
 * - Handles crash recovery (timeout/watchdog)
 * - Returns normalized landmarks + skeleton status
 */
export const usePoseDetection = (videoRef, isActive) => {
  const [isReady, setIsReady] = useState(false);
  const [error, setError] = useState(null);

  const poseRef = useRef(null);
  const animationFrameRef = useRef(null);
  const processingRef = useRef(false);
  const lastFrameTimeRef = useRef(0);
  const lastResultTimeRef = useRef(0);

  // Results holder (ref to avoid re-renders on every frame)
  const resultsRef = useRef(null);
  // Callback subscribers
  const callbackRef = useRef(null);

  useEffect(() => {
    if (!isActive || !videoRef.current) return;

    let isMounted = true;
    let pose = null;

    const initialize = async () => {
      try {
        console.log('Initializing MediaPipe Pose...');
        pose = new Pose({
          locateFile: (file) => {
            // Load from public/mediapipe locally
            return process.env.PUBLIC_URL + `/mediapipe/${file}`;
          }
        });

        pose.setOptions({
          modelComplexity: 1,
          smoothLandmarks: true,
          enableSegmentation: false,
          minDetectionConfidence: 0.5,
          minTrackingConfidence: 0.5
        });

        pose.onResults((results) => {
          if (!isMounted) return;
          processingRef.current = false;
          lastResultTimeRef.current = Date.now();
          resultsRef.current = results;

          if (callbackRef.current) {
            callbackRef.current(results);
          }
        });

        poseRef.current = pose;
        setIsReady(true);
        startLoop();

      } catch (err) {
        console.error('Pose Initialization Error:', err);
        setError('Failed to initialize AI Engine');
      }
    };

    const startLoop = () => {
      if (!isMounted) return;

      const now = Date.now();
      const timeSinceLastFrame = now - lastFrameTimeRef.current;

      // Watchdog: Clear results if stuck for > 5 seconds
      if (now - lastResultTimeRef.current > 5000 && resultsRef.current) {
        resultsRef.current = null; // Clear stale pose
        if (callbackRef.current) callbackRef.current({ poseLandmarks: null }); // Notify listeners
      }

      // 30 FPS throttle
      if (timeSinceLastFrame >= 33) {
        if (videoRef.current &&
          videoRef.current.readyState === 4 &&
          !processingRef.current &&
          poseRef.current) {

          processingRef.current = true;
          lastFrameTimeRef.current = now;
          poseRef.current.send({ image: videoRef.current }).catch(err => {
            console.warn('Frame processing dropped:', err);
            processingRef.current = false;
          });
        }
      }

      animationFrameRef.current = requestAnimationFrame(startLoop);
    };

    initialize();

    return () => {
      isMounted = false;
      if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
      if (pose) pose.close();
    };
  }, [isActive, videoRef]);

  const setOnResults = (cb) => {
    callbackRef.current = cb;
  };

  return { isReady, error, setOnResults };
};