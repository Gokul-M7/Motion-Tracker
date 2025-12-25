import React from 'react';
import { Activity, AlertCircle, CheckCircle } from 'lucide-react';

const TrackerOverlay = ({
    reps,
    feedback,
    score = 100,
    isTracking,
    onStart,
    onStop
}) => {
    return (
        <div className="absolute inset-0 pointer-events-none flex flex-col justify-between p-6">
            {/* Header Stats */}
            <div className="flex justify-between items-start">
                <div className="glass-panel p-4 flex items-center gap-3">
                    <div className="w-12 h-12 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center">
                        <Activity size={24} color="white" />
                    </div>
                    <div>
                        <div className="text-xs text-gray-400 uppercase tracking-wider">Form Score</div>
                        <div className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-green-400 to-blue-500">
                            {score}%
                        </div>
                    </div>
                </div>

                <div className="glass-panel p-4 min-w-[120px] text-center">
                    <div className="text-xs text-gray-400 uppercase tracking-wider">Reps</div>
                    <div className="text-4xl font-black text-white">{reps}</div>
                </div>
            </div>

            {/* Center Feedback Area */}
            <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-full max-w-md text-center pointer-events-none">
                {feedback.map((msg, i) => (
                    <div key={i} className="mb-2 animate-bounce">
                        <span className="inline-block px-4 py-2 rounded-full bg-red-500/80 backdrop-blur-md text-white font-bold shadow-lg border border-red-400">
                            {msg}
                        </span>
                    </div>
                ))}
            </div>

            {/* Footer Controls */}
            <div className="flex justify-center pointer-events-auto">
                {!isTracking ? (
                    <button
                        onClick={onStart}
                        className="px-8 py-4 bg-primary text-black font-bold text-lg rounded-full shadow-[0_0_20px_rgba(0,255,136,0.5)] hover:scale-105 transition-transform flex items-center gap-2"
                    >
                        <PlayIcon /> START WORKOUT
                    </button>
                ) : (
                    <button
                        onClick={onStop}
                        className="px-8 py-4 bg-red-500/20 border border-red-500 text-red-500 font-bold text-lg rounded-full hover:bg-red-500/40 transition-colors"
                    >
                        STOP & FINISH
                    </button>
                )}
            </div>
        </div>
    );
};

const PlayIcon = () => (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
        <path d="M8 5v14l11-7z" />
    </svg>
);

export default TrackerOverlay;
