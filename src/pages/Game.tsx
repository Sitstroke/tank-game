import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useGameStore } from '../store/gameStore';
import { GameEngine } from '../game/GameEngine';
import { LogOut } from 'lucide-react';
import { Minimap } from '../components/Minimap';

export default function Game() {
  const containerRef = useRef<HTMLDivElement>(null);
  const { room, disconnect, nickname, killFeed } = useGameStore();
  const navigate = useNavigate();
  
  const [level, setLevel] = useState(1);
  const [exp, setExp] = useState(0);
  const [hp, setHp] = useState(100);
  const [maxHp, setMaxHp] = useState(100);
  const [shield, setShield] = useState(0);
  const [multiShot, setMultiShot] = useState(1);
  const [bulletSizeMultiplier, setBulletSizeMultiplier] = useState(1);
  const [attackSpeedMultiplier, setAttackSpeedMultiplier] = useState(1);
  const [speedMultiplier, setSpeedMultiplier] = useState(1);
  const [leaderboard, setLeaderboard] = useState<any[]>([]);
  
  useEffect(() => {
    if (!room) {
      navigate('/');
      return;
    }
    
    if (!containerRef.current) return;
    
    const engine = new GameEngine(room);
    engine.init(containerRef.current);
    
    // Subscribe to my player state for UI updates
    room.state.players.onAdd((player: any, sessionId: string) => {
      if (sessionId === room.sessionId) {
        player.onChange(() => {
          setLevel(player.level);
          setExp(player.exp);
          setHp(player.hp);
          setMaxHp(player.maxHp);
          setShield(player.shield);
          setMultiShot(player.multiShot);
          setBulletSizeMultiplier(player.bulletSizeMultiplier);
          setAttackSpeedMultiplier(player.attackSpeedMultiplier);
          setSpeedMultiplier(player.speedMultiplier);
        });
      }
    });
    
    // Update leaderboard periodically
    const lbInterval = setInterval(() => {
      const players = Array.from(room.state.players.values()) as any[];
      // Sort by kills first, then level, then exp
      players.sort((a, b) => {
        if (b.kills !== a.kills) return b.kills - a.kills;
        if (b.level !== a.level) return b.level - a.level;
        return b.exp - a.exp;
      });
      setLeaderboard(players.slice(0, 10));
    }, 1000);
    
    return () => {
      clearInterval(lbInterval);
      engine.destroy();
    };
  }, [room, navigate]);
  
  const handleLeave = () => {
    disconnect();
    navigate('/');
  };
  
  if (!room) return null;
  
  const hpPercent = Math.max(0, Math.min(100, (hp / maxHp) * 100));
  const expPercent = Math.min(100, (exp / (level * 100)) * 100);

  const getKillMessage = (kills: number = 0) => {
    if (kills >= 8) return "已经超神了！拜托谁去杀了他吧！击杀了";
    if (kills >= 7) return "已经如同神一般！击杀了";
    if (kills >= 6) return "已经主宰比赛了！击杀了";
    if (kills >= 5) return "已经无人能挡了！击杀了";
    if (kills >= 4) return "已经暴走了！击杀了";
    if (kills >= 3) return "正在大杀特杀！击杀了";
    return "击杀了";
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-stone-100 font-sans selection:bg-transparent">
      {/* PixiJS Container */}
      <div ref={containerRef} className="absolute inset-0 block w-full h-full" />
      
      {/* HUD Layer - Pointer events none for most parts so we can click the canvas */}
      <div className="absolute inset-0 pointer-events-none flex flex-col justify-between p-4">
        
        {/* Top bar */}
        <div className="flex justify-between items-start">
          {/* Minimap */}
          <div className="w-48 h-48 bg-white/80 border-2 border-stone-200 rounded-xl overflow-hidden pointer-events-auto shadow-xl backdrop-blur-sm relative">
            <Minimap room={room} />
          </div>
          
          {/* Kill Feed (Top Center) */}
          <div className="absolute top-4 left-1/2 -translate-x-1/2 flex flex-col gap-2 pointer-events-none z-50">
            {killFeed.map((event) => (
              <div 
                key={event.id} 
                className="bg-stone-900/80 backdrop-blur-md text-white px-4 py-2 rounded-lg text-sm font-bold flex items-center gap-2 shadow-lg transition-all duration-300 ease-out"
              >
                <span className="text-blue-400">{event.killer}</span>
                <span className={`text-stone-400 ${(event.killerKills && event.killerKills >= 3) ? 'text-yellow-400' : ''}`}>
                  {getKillMessage(event.killerKills)}
                </span>
                <span className="text-red-400">{event.victim}</span>
              </div>
            ))}
          </div>

          {/* Leaderboard */}
          <div className="w-64 bg-white/80 border-2 border-stone-200 rounded-xl p-4 pointer-events-auto backdrop-blur-sm shadow-xl">
            <h3 className="text-stone-800 font-black italic tracking-widest uppercase mb-4 text-center border-b border-stone-200 pb-2">Leaderboard</h3>
            <div className="flex flex-col gap-2">
              {leaderboard.map((p, idx) => (
                <div key={p.id} className={`flex justify-between text-sm ${p.id === room.sessionId ? 'text-blue-600 font-black' : 'text-stone-600 font-bold'}`}>
                  <span className="truncate w-32">
                    {idx === 0 ? '👑 ' : `${idx + 1}. `}
                    {p.nickname}
                  </span>
                  <span className="text-xs">Lv.{p.level} ☠{p.kills}</span>
                </div>
              ))}
              {leaderboard.length === 0 && <div className="text-stone-400 text-sm text-center">等待玩家加入...</div>}
            </div>
          </div>
        </div>
        
        {/* Bottom bar */}
        <div className="flex justify-between items-end">
          {/* Stats & Upgrade */}
          <div className="flex flex-col gap-2 pointer-events-auto">
            <div className="bg-white/80 border-2 border-stone-200 rounded-xl p-4 backdrop-blur-sm shadow-xl flex flex-col gap-2">
              <div className="text-stone-800 font-black italic uppercase tracking-widest text-xl mb-1">LV. {level}</div>
              
              <div className="flex flex-col gap-1 w-64">
                <div className="flex justify-between text-xs font-bold text-stone-500 uppercase">
                  <span>HP</span>
                  <span>{Math.floor(hp)} / {maxHp}</span>
                </div>
                <div className="h-3 bg-stone-200 rounded-full overflow-hidden">
                  <div className="h-full bg-green-500 transition-all duration-300" style={{ width: `${hpPercent}%` }} />
                </div>
              </div>
              
              <div className="flex flex-col gap-1 w-64 mt-2">
                <div className="flex justify-between text-xs font-bold text-stone-500 uppercase">
                  <span>EXP</span>
                  <span>{Math.floor(exp)} / {level * 100}</span>
                </div>
                <div className="h-2 bg-stone-200 rounded-full overflow-hidden">
                  <div className="h-full bg-yellow-400 transition-all duration-300" style={{ width: `${expPercent}%` }} />
                </div>
              </div>
              
              {shield > 0 && (
                <div className="flex flex-col gap-1 w-64 mt-2">
                  <div className="flex justify-between text-xs font-bold text-blue-500 uppercase">
                    <span>SHIELD</span>
                    <span>{Math.floor(shield)} / 200</span>
                  </div>
                  <div className="h-2 bg-stone-200 rounded-full overflow-hidden">
                    <div className="h-full bg-blue-500 transition-all duration-300" style={{ width: `${Math.min(100, (shield / 200) * 100)}%` }} />
                  </div>
                </div>
              )}
              
              <div className="flex flex-wrap gap-2 mt-2 max-w-[256px]">
                {multiShot > 1 && (
                  <div className="px-2 py-1 bg-purple-100 border border-purple-200 text-purple-600 font-bold text-xs rounded uppercase tracking-wider">
                    Multi-Shot x{multiShot}
                  </div>
                )}
                {bulletSizeMultiplier > 1 && (
                  <div className="px-2 py-1 bg-orange-100 border border-orange-200 text-orange-600 font-bold text-xs rounded uppercase tracking-wider">
                    Size x{bulletSizeMultiplier.toFixed(1)}
                  </div>
                )}
                {attackSpeedMultiplier > 1 && (
                  <div className="px-2 py-1 bg-teal-100 border border-teal-200 text-teal-600 font-bold text-xs rounded uppercase tracking-wider">
                    ATK SPD x{attackSpeedMultiplier.toFixed(1)}
                  </div>
                )}
                {speedMultiplier > 1 && (
                  <div className="px-2 py-1 bg-cyan-100 border border-cyan-200 text-cyan-600 font-bold text-xs rounded uppercase tracking-wider">
                    Move SPD x{speedMultiplier.toFixed(1)}
                  </div>
                )}
              </div>
            </div>
          </div>
          
          {/* Action buttons */}
          <div className="pointer-events-auto">
            <button 
              onClick={handleLeave}
              className="flex items-center gap-2 bg-red-600/80 hover:bg-red-500 text-white font-bold py-3 px-6 rounded-xl transition-colors backdrop-blur-sm border-2 border-red-500/50"
            >
              <LogOut className="w-5 h-5" />
              <span className="uppercase tracking-widest">退出战斗</span>
            </button>
          </div>
        </div>
        
      </div>
    </div>
  );
}