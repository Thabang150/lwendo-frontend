import { Menu } from 'lucide-react';

export default function Topbar({ onMenuClick }) {
  return (
    <header className="topbar">
      <button
        aria-label="Open navigation menu"
        className="icon-button topbar__menu"
        onClick={onMenuClick}
        type="button"
      >
        <Menu size={21} />
      </button>
      <span className="topbar__context">Procurement operations</span>
      <span className="topbar__workspace">LWENDO <span>WORKSPACE</span></span>
    </header>
  );
}
