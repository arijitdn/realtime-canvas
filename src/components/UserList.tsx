'use client';

interface User {
  id: string;
  name: string;
  color: string;
  cursor: { x: number; y: number } | null;
}

interface UserListProps {
  users: User[];
  currentUserId: string | null;
}

export default function UserList({ users, currentUserId }: UserListProps) {
  return (
    <div className="p-4 bg-white border-l border-gray-200 min-w-[200px]">
      <h3 className="font-semibold text-gray-800 mb-3">Users ({users.length})</h3>
      <div className="space-y-2">
        {users.map((user) => (
          <div
            key={user.id}
            className={`flex items-center gap-2 p-2 rounded ${
              user.id === currentUserId ? 'bg-blue-50' : 'bg-gray-50'
            }`}
          >
            <div
              className="w-4 h-4 rounded-full"
              style={{ backgroundColor: user.color }}
            />
            <span className="text-sm text-gray-700">
              {user.name}
              {user.id === currentUserId && ' (You)'}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
