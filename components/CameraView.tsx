import React, { useRef, useEffect, useState, useCallback } from 'react';
import Webcam from 'react-webcam';
import * as cocoSsd from '@tensorflow-models/coco-ssd';
import * as tf from '@tensorflow/tfjs';
import { DetectionBox } from '../types';

interface CameraViewProps {
  onDetectionsUpdate: (detections: DetectionBox[]) => void;
  onSystemReady: () => void;
  isAnalyzing: boolean;
  setWebcamRef: (ref: Webcam | null) => void;
  facingMode: "user" | "environment";
  isDetectionEnabled: boolean;
}

export const CameraView: React.FC<CameraViewProps> = ({ 
  onDetectionsUpdate, 
  onSystemReady, 
  isAnalyzing,
  setWebcamRef,
  facingMode,
  isDetectionEnabled
}) => {
  const webcamRef = useRef<Webcam>(null);
  const requestRef = useRef<number | null>(null);
  const modelRef = useRef<cocoSsd.ObjectDetection | null>(null);
  
  // Track how long objects have been seen to implement the "lock on > 1s" feature
  const trackerRef = useRef<Map<string, number>>(new Map());

  // Initialize TensorFlow
  useEffect(() => {
    const loadModel = async () => {
      try {
        await tf.ready();
        const model = await cocoSsd.load({ base: 'lite_mobilenet_v2' });
        modelRef.current = model;
        console.log("Neural Net Loaded");
        onSystemReady();
      } catch (err) {
        console.error("Failed to load TF model", err);
      }
    };
    loadModel();
  }, [onSystemReady]);

  // Detection Loop
  const detect = useCallback(async () => {
    // If detection is disabled, clear existing boxes and loop without processing
    if (!isDetectionEnabled) {
      onDetectionsUpdate([]);
      requestRef.current = requestAnimationFrame(detect);
      return;
    }

    if (
      typeof webcamRef.current !== "undefined" &&
      webcamRef.current !== null &&
      webcamRef.current.video?.readyState === 4 &&
      modelRef.current &&
      !isAnalyzing // Pause detection while Gemini is analyzing to save resources
    ) {
      const video = webcamRef.current.video;
      const { videoWidth, videoHeight } = video;

      // Force video dimensions to avoid squashing
      webcamRef.current.video.width = videoWidth;
      webcamRef.current.video.height = videoHeight;

      const predictions = await modelRef.current.detect(video);
      
      const now = Date.now();
      const currentFrameDetections: DetectionBox[] = [];
      const newTracker = new Map<string, number>();

      predictions.forEach(prediction => {
        // Bounding box: [x, y, width, height]
        let [x, y, width, height] = prediction.bbox;

        // If the camera is mirrored (user facing), we must flip the bounding box X coordinate
        // to match the visual 'mirror' effect.
        if (facingMode === "user") {
           x = videoWidth - x - width;
        }

        const label = prediction.class.toUpperCase();
        
        // Create a unique-ish key for tracking
        const trackKey = label; 
        
        let firstSeen = trackerRef.current.get(trackKey);
        
        if (!firstSeen) {
            firstSeen = now;
        }
        
        // Keep it in the new tracker
        newTracker.set(trackKey, firstSeen);

        const timeVisible = now - firstSeen;
        const isLocked = timeVisible > 1000; // 1 second threshold

        currentFrameDetections.push({
          x, y, width, height,
          label,
          score: prediction.score,
          class: prediction.class,
          timestamp: now,
          locked: isLocked
        });
      });

      // Update tracker state
      trackerRef.current = newTracker;

      onDetectionsUpdate(currentFrameDetections);
    }
    
    requestRef.current = requestAnimationFrame(detect);
  }, [onDetectionsUpdate, isAnalyzing, isDetectionEnabled, facingMode]);

  useEffect(() => {
    requestRef.current = requestAnimationFrame(detect);
    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [detect]);

  // Pass ref back to parent
  useEffect(() => {
    setWebcamRef(webcamRef.current);
  }, [webcamRef, setWebcamRef]);

  return (
    <div className="absolute inset-0 z-0 flex items-center justify-center bg-black">
       <Webcam
        ref={webcamRef}
        muted={true} 
        screenshotFormat="image/jpeg"
        mirrored={facingMode === "user"}
        videoConstraints={{
          facingMode: facingMode
          // Removed specific width/height constraints to allow browser to handle orientation naturally
        }}
        className="absolute inset-0 w-full h-full object-cover" 
      />
    </div>
  );
};