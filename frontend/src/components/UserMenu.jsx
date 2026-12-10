import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronDown, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function UserMenu() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const roleLabel = user.role === 'admin' ? 'Administrator' : 'Traveler';

  return (
    <div className="relative border-l border-line pl-5">
      <button className="flex items-center gap-8 text-left" onClick={() => setOpen((o) => !o)}>
        <span>
          <span className="block text-xs font-medium">{user.name}</span>
          <span className="block text-[10px] text-gray-500">{roleLabel}</span>
        </span>
        <ChevronDown size={14} className="text-gray-500" />
      </button>
      {open && (
        <div className="absolute right-0 top-11 z-40 w-40 rounded-md border border-line bg-white p-1 shadow-lg">
          <button
            className="flex w-full items-center gap-2 rounded px-3 py-2 text-xs hover:bg-surface"
            onClick={() => { logout(); navigate('/login'); }}
          >
            <LogOut size={13} /> Log out
          </button>
        </div>
      )}
    </div>
  );
}
