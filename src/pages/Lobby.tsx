import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useGameStore } from '../store/gameStore';
import { Crosshair, Bot, Users } from 'lucide-react';

export default function Lobby() {
  const [name, setName] = useState('');
  const [botCount, setBotCount] = useState(3);
  const [isConnecting, setIsConnecting] = useState(false);
  const navigate = useNavigate();
  const { connect } = useGameStore();

  const handleStart = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    
    setIsConnecting(true);
    try {
      await connect(name, botCount);
      navigate('/play');
    } catch (err) {
      alert('连接服务器失败，请稍后重试');
    } finally {
      setIsConnecting(false);
    }
  };

  return (
    <div className="min-h-screen bg-stone-100 flex flex-col items-center justify-center relative overflow-hidden font-sans">
      {/* Background grid */}
      <div className="absolute inset-0 bg-[linear-gradient(rgba(0,0,0,0.05)_1px,transparent_1px),linear-gradient(90deg,rgba(0,0,0,0.05)_1px,transparent_1px)] bg-[size:40px_40px] pointer-events-none" />
      
      {/* Decorative blurred blobs */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-blue-500/10 rounded-full blur-[100px] pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-rose-500/10 rounded-full blur-[100px] pointer-events-none" />

      <div className="relative z-10 w-full max-w-md p-8 flex flex-col items-center">
        {/* Logo / Title */}
        <div className="mb-8 text-center">
          <div className="flex items-center justify-center gap-3 mb-4">
            <Crosshair className="w-12 h-12 text-blue-600" />
            <h1 className="text-5xl font-black text-stone-800 tracking-tighter uppercase italic">
              STEEL<span className="text-blue-600">ARENA</span>
            </h1>
          </div>
          <p className="text-stone-500 tracking-widest text-sm uppercase">钢铁乱斗 - 适者生存</p>
        </div>

        {/* Input Form */}
        <form onSubmit={handleStart} className="w-full flex flex-col gap-4">
          <div className="relative">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="输入你的代号"
              maxLength={12}
              className="w-full bg-white border-2 border-stone-200 text-stone-800 text-center text-xl py-4 px-6 rounded-xl outline-none focus:border-blue-500 transition-all duration-300 placeholder:text-stone-400 font-bold tracking-wider shadow-sm"
              required
            />
          </div>

          {/* Bot Count Selector */}
          <div className="bg-white border-2 border-stone-200 rounded-xl p-4 shadow-sm">
            <div className="flex items-center gap-2 mb-3">
              <Bot className="w-5 h-5 text-stone-500" />
              <span className="text-stone-600 font-bold text-sm uppercase tracking-wider">电脑玩家</span>
            </div>
            <div className="flex gap-2">
              {[0, 1, 2, 3, 5, 8].map((count) => (
                <button
                  key={count}
                  type="button"
                  onClick={() => setBotCount(count)}
                  className={`flex-1 py-2 rounded-lg text-sm font-bold transition-all duration-200 ${
                    botCount === count
                      ? 'bg-blue-600 text-white shadow-md'
                      : 'bg-stone-100 text-stone-500 hover:bg-stone-200'
                  }`}
                >
                  {count === 0 ? '关闭' : `${count}人`}
                </button>
              ))}
            </div>
          </div>

          {/* Player count hint */}
          <div className="flex items-center justify-center gap-2 text-stone-400 text-sm">
            <Users className="w-4 h-4" />
            <span>你和朋友 + {botCount} 个电脑 = {botCount + 1}+ 人战场</span>
          </div>
          
          <button
            type="submit"
            disabled={isConnecting || !name.trim()}
            className="w-full bg-blue-600 hover:bg-blue-500 disabled:bg-stone-300 disabled:text-stone-500 text-white font-black text-2xl py-4 rounded-xl transition-all duration-300 transform hover:scale-[1.02] active:scale-95 shadow-[0_4px_14px_rgba(37,99,235,0.3)] hover:shadow-[0_6px_20px_rgba(37,99,235,0.4)] disabled:shadow-none uppercase tracking-widest"
          >
            {isConnecting ? '连接中...' : '开始游戏'}
          </button>
        </form>
      </div>
    </div>
  );
}
