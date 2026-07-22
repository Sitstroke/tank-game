import { create } from 'zustand';
import * as Colyseus from 'colyseus.js';

export interface KillEvent {
  id: string;
  killer: string;
  victim: string;
  killerKills?: number;
  timestamp: number;
}

interface GameState {
  client: Colyseus.Client | null;
  room: Colyseus.Room | null;
  nickname: string;
  killFeed: KillEvent[];
  setNickname: (name: string) => void;
  addKillEvent: (event: Omit<KillEvent, 'id' | 'timestamp'>) => void;
  removeKillEvent: (id: string) => void;
  connect: (nickname: string, botCount?: number) => Promise<void>;
  disconnect: () => void;
}

export const useGameStore = create<GameState>((set, get) => ({
  client: null,
  room: null,
  nickname: '',
  killFeed: [],
  setNickname: (name) => set({ nickname: name }),
  addKillEvent: (event) => {
    const id = Math.random().toString(36).substr(2, 9);
    const newEvent = { ...event, id, timestamp: Date.now() };
    set((state) => ({
      killFeed: [newEvent, ...state.killFeed].slice(0, 5) // Keep last 5
    }));
    
    // Auto remove after 3 seconds
    setTimeout(() => {
      get().removeKillEvent(id);
    }, 3000);
  },
  removeKillEvent: (id) => set((state) => ({
    killFeed: state.killFeed.filter((e) => e.id !== id)
  })),
  connect: async (nickname, botCount = 0) => {
    try {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const defaultHost = `${protocol}//${window.location.host}`;
      const serverUrl = import.meta.env.VITE_SERVER_URL || (import.meta.env.DEV ? 'ws://localhost:3001' : defaultHost);
      const client = new Colyseus.Client(serverUrl);
      const room = await client.joinOrCreate('arena', { nickname, botCount });
      
      room.onMessage('kill', (data: { killer: string, victim: string, killerKills?: number }) => {
        get().addKillEvent(data);
      });
      
      set({ client, room, nickname });
      
      room.onLeave(() => {
        set({ room: null });
      });
    } catch (e) {
      console.error('Failed to connect to game server', e);
      throw e;
    }
  },
  disconnect: () => {
    const { room } = get();
    if (room) {
      room.leave();
    }
    set({ room: null, client: null });
  }
}));
