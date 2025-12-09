import React, { useEffect, useRef } from 'react';
import { LiveStatus } from '../types';

interface Props {
  analyser: AnalyserNode | null;
  status: LiveStatus;
}

export const AudioVisualizer: React.FC<Props> = ({ analyser, status }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationRef = useRef<number>();

  useEffect(() => {
    if (!canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const render = () => {
      // Clear canvas
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      
      if (status !== LiveStatus.CONNECTED || !analyser) {
        // Draw idle line
        ctx.beginPath();
        ctx.moveTo(0, canvas.height / 2);
        ctx.lineTo(canvas.width, canvas.height / 2);
        ctx.strokeStyle = '#334155'; // Slate 700
        ctx.lineWidth = 2;
        ctx.stroke();
        return;
      }

      const bufferLength = analyser.frequencyBinCount;
      const dataArray = new Uint8Array(bufferLength);
      analyser.getByteFrequencyData(dataArray);

      const barWidth = (canvas.width / bufferLength) * 2.5;
      let barHeight;
      let x = 0;

      for (let i = 0; i < bufferLength; i++) {
        barHeight = dataArray[i] / 2;

        const gradient = ctx.createLinearGradient(0, canvas.height - barHeight, 0, canvas.height);
        gradient.addColorStop(0, '#38bdf8'); // Sky 400
        gradient.addColorStop(1, '#0ea5e9'); // Sky 500

        ctx.fillStyle = gradient;
        
        // Center the visualization
        const y = (canvas.height - barHeight) / 2;
        
        // Mirror effect for wave look
        ctx.fillRect(x, y, barWidth, barHeight);
        
        x += barWidth + 1;
      }
      
      animationRef.current = requestAnimationFrame(render);
    };

    render();

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [analyser, status]);

  return (
    <div className="w-full h-24 bg-slate-900/50 rounded-xl overflow-hidden border border-slate-700 shadow-inner">
      <canvas 
        ref={canvasRef} 
        width={400} 
        height={100} 
        className="w-full h-full"
      />
    </div>
  );
};