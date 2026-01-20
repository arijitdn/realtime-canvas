'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { Socket } from 'socket.io-client';

interface DrawingPoint {
  x: number;
  y: number;
  pressure?: number;
}

interface DrawingPath {
  id: string;
  userId: string;
  color: string;
  lineWidth: number;
  points: DrawingPoint[];
}

interface User {
  id: string;
  name: string;
  color: string;
  cursor: { x: number; y: number } | null;
}

interface CanvasProps {
  socket: Socket | null;
  roomId: string;
  color: string;
  lineWidth: number;
  currentUser: User | null;
}

export default function Canvas({ socket, roomId, color, lineWidth, currentUser }: CanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [currentPath, setCurrentPath] = useState<DrawingPath | null>(null);
  const [paths, setPaths] = useState<DrawingPath[]>([]);
  const [users, setUsers] = useState<Map<string, User>>(new Map());
  const [cursorPositions, setCursorPositions] = useState<Map<string, { x: number; y: number }>>(new Map());
  
  // Use refs to avoid stale closure issues in event handlers
  const isDrawingRef = useRef(false);
  const currentPathRef = useRef<DrawingPath | null>(null);

  // Get canvas coordinates from mouse/touch event
  const getCanvasCoordinates = useCallback((e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;

    const rect = canvas.getBoundingClientRect();

    if ('touches' in e) {
      const touch = e.touches[0];
      return {
        x: touch.clientX - rect.left,
        y: touch.clientY - rect.top,
      };
    } else {
      return {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
      };
    }
  }, []);

  // Draw a path on the canvas
  const drawPath = useCallback((path: DrawingPath) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Save context state
    ctx.save();

    ctx.strokeStyle = path.color;
    ctx.lineWidth = path.lineWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (path.points.length === 0) {
      ctx.restore();
      return;
    }

    ctx.beginPath();
    ctx.moveTo(path.points[0].x, path.points[0].y);

    for (let i = 1; i < path.points.length; i++) {
      ctx.lineTo(path.points[i].x, path.points[i].y);
    }

    ctx.stroke();
    
    // Restore context state
    ctx.restore();
  }, []);

  // Redraw all paths
  const redrawCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    
    // Ensure canvas size matches display size
    if (canvas.width !== rect.width * dpr || canvas.height !== rect.height * dpr) {
      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;
      canvas.style.width = rect.width + 'px';
      canvas.style.height = rect.height + 'px';
    }
    
    // Reset transform and scale for DPR
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.scale(dpr, dpr);
    
    // Clear canvas
    ctx.clearRect(0, 0, rect.width, rect.height);
    
    // Draw all paths
    paths.forEach((path, index) => {
      if (path.points && path.points.length > 0) {
        ctx.save();
        ctx.strokeStyle = path.color;
        ctx.lineWidth = path.lineWidth;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.fillStyle = path.color;
        
        if (path.points.length === 1) {
          // Draw a dot for single-point paths
          ctx.beginPath();
          ctx.arc(path.points[0].x, path.points[0].y, path.lineWidth / 2, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Draw the path
          ctx.beginPath();
          ctx.moveTo(path.points[0].x, path.points[0].y);
          for (let i = 1; i < path.points.length; i++) {
            ctx.lineTo(path.points[i].x, path.points[i].y);
          }
          ctx.stroke();
        }
        ctx.restore();
      }
    });

    // Draw cursors
    cursorPositions.forEach((pos, userId) => {
      const user = users.get(userId);
      if (user && userId !== currentUser?.id) {
        ctx.save();
        ctx.fillStyle = user.color;
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, 5, 0, Math.PI * 2);
        ctx.fill();
        
        // Draw user name
        ctx.fillStyle = '#000';
        ctx.font = '12px sans-serif';
        ctx.fillText(user.name, pos.x + 8, pos.y - 8);
        ctx.restore();
      }
    });
  }, [paths, cursorPositions, users, currentUser]);

  // Redraw whenever paths, cursorPositions, or users change
  useEffect(() => {
    // Use requestAnimationFrame to ensure canvas is ready
    const rafId = requestAnimationFrame(() => {
      redrawCanvas();
    });
    return () => cancelAnimationFrame(rafId);
  }, [paths, cursorPositions, users, currentUser, redrawCanvas]);

  // Set up canvas size
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const resizeCanvas = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      const displayWidth = rect.width;
      const displayHeight = rect.height;
      
      // Set actual size in memory (scaled for DPR)
      canvas.width = displayWidth * dpr;
      canvas.height = displayHeight * dpr;
      
      // Scale the context back down to CSS pixels
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.scale(dpr, dpr);
      }
      
      // Set CSS size
      canvas.style.width = displayWidth + 'px';
      canvas.style.height = displayHeight + 'px';
      
      redrawCanvas();
    };

    // Use ResizeObserver for better performance
    const resizeObserver = new ResizeObserver(resizeCanvas);
    resizeObserver.observe(canvas);

    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);
    
    return () => {
      resizeObserver.disconnect();
      window.removeEventListener('resize', resizeCanvas);
    };
  }, [redrawCanvas]);

  // Socket event handlers
  useEffect(() => {
    if (!socket) return;

    const handleRoomState = ({ paths: serverPaths, users: serverUsers }: { paths: DrawingPath[]; users: User[] }) => {
      setPaths(serverPaths);
      const usersMap = new Map(serverUsers.map(u => [u.id, u]));
      setUsers(usersMap);
      // Force redraw with server paths
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const dpr = window.devicePixelRatio || 1;
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          ctx.scale(dpr, dpr);
          serverPaths.forEach(path => {
            if (path.points.length === 0) return;
            ctx.strokeStyle = path.color;
            ctx.lineWidth = path.lineWidth;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.beginPath();
            if (path.points.length === 1) {
              ctx.fillStyle = path.color;
              ctx.arc(path.points[0].x, path.points[0].y, path.lineWidth / 2, 0, Math.PI * 2);
              ctx.fill();
            } else {
              ctx.moveTo(path.points[0].x, path.points[0].y);
              for (let i = 1; i < path.points.length; i++) {
                ctx.lineTo(path.points[i].x, path.points[i].y);
              }
              ctx.stroke();
            }
          });
        }
      }
    };

    const handleDrawStart = ({ path, userId }: { path: DrawingPath; userId: string }) => {
      // Immediately draw the starting point on canvas
      const canvas = canvasRef.current;
      if (canvas && path.points.length > 0) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const dpr = window.devicePixelRatio || 1;
          const point = path.points[0];
          
          ctx.save();
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          ctx.scale(dpr, dpr);
          ctx.fillStyle = path.color;
          ctx.beginPath();
          ctx.arc(point.x, point.y, path.lineWidth / 2, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
      
      // Update state
      setPaths((prev) => {
        if (prev.find(p => p.id === path.id)) {
          return prev;
        }
        return [...prev, path];
      });
    };

    const handleDrawMove = ({ pathId, point, userId }: { pathId: string; point: DrawingPoint; userId: string }) => {
      // Immediately draw the line segment on canvas for smooth real-time updates
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          // Find the path to get its properties
          setPaths((prev) => {
            const existingPath = prev.find(p => p.id === pathId);
            if (existingPath && existingPath.points.length > 0) {
              const lastPoint = existingPath.points[existingPath.points.length - 1];
              const dpr = window.devicePixelRatio || 1;
              
              // Draw the line segment immediately
              ctx.save();
              ctx.setTransform(1, 0, 0, 1, 0, 0);
              ctx.scale(dpr, dpr);
              ctx.strokeStyle = existingPath.color;
              ctx.lineWidth = existingPath.lineWidth;
              ctx.lineCap = 'round';
              ctx.lineJoin = 'round';
              ctx.beginPath();
              ctx.moveTo(lastPoint.x, lastPoint.y);
              ctx.lineTo(point.x, point.y);
              ctx.stroke();
              ctx.restore();
            }
            
            // Update state
            if (!existingPath) {
              const newPath: DrawingPath = {
                id: pathId,
                userId: userId,
                color: '#000000',
                lineWidth: 5,
                points: [point]
              };
              return [...prev, newPath];
            }
            
            return prev.map((p) => {
              if (p.id === pathId) {
                return { ...p, points: [...p.points, point] };
              }
              return p;
            });
          });
        }
      }
    };

    const handleCursorMove = ({ userId, x, y }: { userId: string; x: number; y: number }) => {
      setCursorPositions((prev) => {
        const newMap = new Map(prev);
        newMap.set(userId, { x, y });
        return newMap;
      });
    };

    const handleCanvasCleared = () => {
      setPaths([]);
    };

    const handlePathRemoved = ({ pathId }: { pathId: string }) => {
      setPaths((prev) => prev.filter((p) => p.id !== pathId));
    };

    const handleUserJoined = (user: User) => {
      setUsers((prev) => {
        const newMap = new Map(prev);
        newMap.set(user.id, user);
        return newMap;
      });
    };

    const handleUserLeft = ({ userId }: { userId: string }) => {
      setUsers((prev) => {
        const newMap = new Map(prev);
        newMap.delete(userId);
        return newMap;
      });
      setCursorPositions((prev) => {
        const newMap = new Map(prev);
        newMap.delete(userId);
        return newMap;
      });
    };

    socket.on('room-state', handleRoomState);
    socket.on('draw-start', handleDrawStart);
    socket.on('draw-move', handleDrawMove);
    socket.on('draw-end', () => {}); // No action needed
    socket.on('cursor-move', handleCursorMove);
    socket.on('canvas-cleared', handleCanvasCleared);
    socket.on('path-removed', handlePathRemoved);
    socket.on('user-joined', handleUserJoined);
    socket.on('user-left', handleUserLeft);

    return () => {
      socket.off('room-state', handleRoomState);
      socket.off('draw-start');
      socket.off('draw-move');
      socket.off('draw-end');
      socket.off('cursor-move', handleCursorMove);
      socket.off('canvas-cleared', handleCanvasCleared);
      socket.off('path-removed', handlePathRemoved);
      socket.off('user-joined', handleUserJoined);
      socket.off('user-left', handleUserLeft);
    };
  }, [socket, roomId]);

  const startDrawing = useCallback((e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    const point = getCanvasCoordinates(e);
    if (!point || !socket || !socket.id) {
      return;
    }

    setIsDrawing(true);
    isDrawingRef.current = true;
    const pathId = `path-${Date.now()}-${Math.random()}`;
    const path: DrawingPath = {
      id: pathId,
      userId: socket.id,
      color,
      lineWidth,
      points: [point],
    };

    setCurrentPath(path);
    currentPathRef.current = path;
    setPaths((prev) => [...prev, path]);

    socket.emit('draw-start', { roomId, pathId, point, color, lineWidth });
  }, [getCanvasCoordinates, socket, roomId, color, lineWidth]);

  const draw = useCallback((e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    // Use refs to avoid stale closure issues
    const drawingPath = currentPathRef.current;
    if (!isDrawingRef.current || !drawingPath || !socket) {
      return;
    }

    const point = getCanvasCoordinates(e);
    if (!point) return;

    // Update current path ref
    const newPoints = [...drawingPath.points, point];
    currentPathRef.current = { ...drawingPath, points: newPoints };
    
    // Update state for redraw
    setCurrentPath((prev) => (prev ? { ...prev, points: [...prev.points, point] } : null));
    setPaths((prev) =>
      prev.map((p) =>
        p.id === drawingPath.id ? { ...p, points: [...p.points, point] } : p
      )
    );

    // Emit draw-move event
    socket.emit('draw-move', { roomId, pathId: drawingPath.id, point });
  }, [socket, roomId, getCanvasCoordinates]);

  const stopDrawing = useCallback(() => {
    const drawingPath = currentPathRef.current;
    if (!isDrawingRef.current || !drawingPath || !socket) return;

    setIsDrawing(false);
    isDrawingRef.current = false;
    socket.emit('draw-end', { roomId, pathId: drawingPath.id });
    setCurrentPath(null);
    currentPathRef.current = null;
  }, [socket, roomId]);

  const handleMouseMove = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!socket) return;

    const point = getCanvasCoordinates(e);
    if (point) {
      socket.emit('cursor-move', { roomId, x: point.x, y: point.y });
    }

    // Use ref to check drawing state to avoid stale closure
    if (isDrawingRef.current) {
      draw(e);
    }
  }, [socket, roomId, getCanvasCoordinates, draw]);

  const clearCanvas = useCallback(() => {
    if (!socket) return;
    socket.emit('clear-canvas', { roomId });
  }, [socket, roomId]);

  const undo = useCallback(() => {
    if (!socket) return;
    socket.emit('undo', { roomId });
  }, [socket, roomId]);


  return (
    <div className="relative w-full h-full min-h-0">
      <canvas
        ref={canvasRef}
        onMouseDown={startDrawing}
        onMouseMove={handleMouseMove}
        onMouseUp={stopDrawing}
        onMouseLeave={stopDrawing}
        onTouchStart={startDrawing}
        onTouchMove={draw}
        onTouchEnd={stopDrawing}
        className="absolute inset-0 cursor-crosshair bg-white w-full h-full"
        style={{ touchAction: 'none' }}
      />
    </div>
  );
}
