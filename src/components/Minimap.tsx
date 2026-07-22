import { useEffect, useRef } from 'react';
import * as Colyseus from 'colyseus.js';

interface MinimapProps {
  room: Colyseus.Room<any>;
}

export function Minimap({ room }: MinimapProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;

    const render = () => {
      // Clear background
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // The map size is 2000x2000, canvas size is 192x192
      const scale = canvas.width / 2000;

      // Find top player
      let topPlayerId = '';
      let maxScore = -1;
      room.state.players.forEach((player: any, sessionId: string) => {
        // Score logic: kills is primary, level is secondary, exp is tertiary
        const score = player.kills * 10000000 + player.level * 100000 + player.exp;
        if (score > maxScore) {
          maxScore = score;
          topPlayerId = sessionId;
        }
      });

      // Draw resources
      room.state.resources.forEach((resource: any) => {
        if (resource.type === 'health') ctx.fillStyle = '#ef4444';
        else if (resource.type === 'shield') ctx.fillStyle = '#3b82f6';
        else if (resource.type === 'multishot') ctx.fillStyle = '#a855f7';
        else ctx.fillStyle = '#eab308';
        
        ctx.beginPath();
        ctx.arc(resource.x * scale, resource.y * scale, 1.5, 0, Math.PI * 2);
        ctx.fill();
      });

      // Draw players
      room.state.players.forEach((player: any, sessionId: string) => {
        const isMe = sessionId === room.sessionId;
        const isTop = sessionId === topPlayerId;
        const px = player.x * scale;
        const py = player.y * scale;

        if (isTop) {
          // Draw Devil
          ctx.fillStyle = isMe ? '#3b82f6' : '#9333ea'; // Purple devil for enemy, blue devil for me
          
          // Head
          ctx.beginPath();
          ctx.arc(px, py, 4, 0, Math.PI * 2);
          ctx.fill();
          
          // Left horn
          ctx.beginPath();
          ctx.moveTo(px - 2, py - 2);
          ctx.lineTo(px - 5, py - 6);
          ctx.lineTo(px - 1, py - 4);
          ctx.fill();
          
          // Right horn
          ctx.beginPath();
          ctx.moveTo(px + 2, py - 2);
          ctx.lineTo(px + 5, py - 6);
          ctx.lineTo(px + 1, py - 4);
          ctx.fill();
        } else {
          // Normal player
          ctx.fillStyle = isMe ? '#3b82f6' : '#ef4444';
          ctx.beginPath();
          ctx.arc(px, py, isMe ? 4 : 3, 0, Math.PI * 2);
          ctx.fill();
        }

        if (isMe) {
          // Draw view frustum
          ctx.strokeStyle = 'rgba(59, 130, 246, 0.3)';
          ctx.lineWidth = 1;
          ctx.strokeRect(
            (player.x - window.innerWidth / 2) * scale,
            (player.y - window.innerHeight / 2) * scale,
            window.innerWidth * scale,
            window.innerHeight * scale
          );
        }
      });

      animationFrameId = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(animationFrameId);
    };
  }, [room]);

  return (
    <canvas
      ref={canvasRef}
      width={192}
      height={192}
      className="w-full h-full"
    />
  );
}
