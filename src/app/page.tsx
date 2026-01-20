'use client';

import { useEffect, useState } from 'react';
import { useSocket } from '@/hooks/useSocket';
import Canvas from '@/components/Canvas';
import Toolbar from '@/components/Toolbar';
import UserList from '@/components/UserList';

interface User {
  id: string;
  name: string;
  color: string;
  cursor: { x: number; y: number } | null;
}

export default function Home() {
  const { socket, isConnected } = useSocket();
  const [roomId, setRoomId] = useState<string>('');
  const [userName, setUserName] = useState<string>('');
  const [hasJoined, setHasJoined] = useState(false);
  const [color, setColor] = useState('#000000');
  const [lineWidth, setLineWidth] = useState(5);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [users, setUsers] = useState<User[]>([]);

  useEffect(() => {
    // Generate a default room ID from URL or create new one
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const urlRoomId = params.get('room');
      if (urlRoomId) {
        setRoomId(urlRoomId);
      } else {
        const newRoomId = `room-${Math.random().toString(36).substring(2, 9)}`;
        setRoomId(newRoomId);
        window.history.replaceState({}, '', `?room=${newRoomId}`);
      }
    }
  }, []);

  useEffect(() => {
    if (!socket) return;

    const handleRoomState = ({ users: serverUsers }: { paths: any[]; users: User[] }) => {
      setUsers(serverUsers);
      const user = serverUsers.find(u => u.id === socket.id);
      if (user) {
        setCurrentUser(user);
      }
    };

    const handleUserJoined = (user: User) => {
      setUsers((prev) => {
        if (prev.find(u => u.id === user.id)) {
          return prev;
        }
        return [...prev, user];
      });
    };

    const handleUserLeft = ({ userId }: { userId: string }) => {
      setUsers((prev) => prev.filter(u => u.id !== userId));
      if (currentUser?.id === userId) {
        setCurrentUser(null);
      }
    };

    socket.on('room-state', handleRoomState);
    socket.on('user-joined', handleUserJoined);
    socket.on('user-left', handleUserLeft);

    return () => {
      socket.off('room-state', handleRoomState);
      socket.off('user-joined', handleUserJoined);
      socket.off('user-left', handleUserLeft);
    };
  }, [socket]);

  const handleJoin = () => {
    if (!socket || !roomId || !userName.trim()) return;
    
    // Ensure socket is connected before joining
    if (socket.connected) {
      socket.emit('join-room', { roomId, userName: userName.trim() });
      setHasJoined(true);
    } else {
      // Wait for connection
      socket.once('connect', () => {
        socket.emit('join-room', { roomId, userName: userName.trim() });
        setHasJoined(true);
      });
    }
  };

  const handleExport = () => {
    const canvas = document.querySelector('canvas');
    if (!canvas) return;

    const link = document.createElement('a');
    link.download = `canvas-${Date.now()}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  const handleClear = () => {
    if (!socket) return;
    socket.emit('clear-canvas', { roomId });
  };

  const handleUndo = () => {
    if (!socket) return;
    socket.emit('undo', { roomId });
  };

  if (!hasJoined) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-100">
        <div className="bg-white p-8 rounded-lg shadow-lg max-w-md w-full">
          <h1 className="text-2xl font-bold mb-6 text-gray-800">Join Collaborative Canvas</h1>
          
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Your Name
              </label>
              <input
                type="text"
                value={userName}
                onChange={(e) => setUserName(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && handleJoin()}
                placeholder="Enter your name"
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-gray-900 bg-white placeholder-gray-400"
                autoFocus
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Room ID
              </label>
              <input
                type="text"
                value={roomId}
                onChange={(e) => setRoomId(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && handleJoin()}
                placeholder="Room ID"
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-gray-900 bg-white placeholder-gray-400"
              />
              <p className="mt-1 text-xs text-gray-500">
                Share this room ID with others to collaborate
              </p>
            </div>

            <div className="flex items-center gap-2 text-sm text-gray-600">
              <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'}`} />
              <span>{isConnected ? 'Connected' : 'Connecting...'}</span>
            </div>

            <button
              onClick={handleJoin}
              disabled={!isConnected || !userName.trim() || !roomId}
              className="w-full px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
            >
              Join Room
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen bg-gray-100">
      <Toolbar
        color={color}
        lineWidth={lineWidth}
        onColorChange={setColor}
        onLineWidthChange={setLineWidth}
        onExport={handleExport}
        onClear={handleClear}
        onUndo={handleUndo}
      />
      
      <div className="flex flex-1 overflow-hidden min-h-0">
        <div className="flex-1 relative min-w-0 min-h-0">
          {socket && (
            <Canvas
              socket={socket}
              roomId={roomId}
              color={color}
              lineWidth={lineWidth}
              currentUser={currentUser}
            />
          )}
        </div>
        
        <UserList users={users} currentUserId={socket?.id || null} />
      </div>

      <div className="px-4 py-2 bg-white border-t border-gray-200 flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm text-gray-600">
          <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'}`} />
          <span>{isConnected ? 'Connected' : 'Disconnected'}</span>
        </div>
        <div className="text-sm text-gray-600">
          Room: <span className="font-mono font-semibold">{roomId}</span>
          {socket?.id && (
            <span className="ml-2 text-xs">(ID: {socket.id.slice(0, 8)})</span>
          )}
        </div>
      </div>
    </div>
  );
}
