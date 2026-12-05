import { useEffect, useState } from 'react';
import { Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../store/useAuthStore';
import { useDriverStore } from '../../store/useDriverStore';
import { useRideStore } from '../../store/useRideStore';
import { logout } from '../../api/auth';
import TopNav from './TopNav';
import ToastContainer from '../ui/ToastContainer';
import Icon from '../ui/Icon';
import { allNavItems, navGroups } from './navConfig';
import { PERM, useCan } from '../../hooks/useCan';
import { getMe } from '../../api/access';
import { HeaderSlotProvider } from './HeaderSlot';
import { useWebSocket } from '../../hooks/useWebSocket';
import { useRideAlert } from '../../hooks/useRideAlert';

export default function AppShell() {
  const can = useCan();
  const canLive = can(PERM.liveMap, PERM.assign);
  useWebSocket(canLive);
  useRideAlert();
  const clearAuth = useAuthStore((s) => s.clearAuth);
  const admin = useAuthStore((s) => s.admin);
  const setAdmin = useAuthStore((s) => s.setAdmin);
  const markAccessChecked = useAuthStore((s) => s.markAccessChecked);

  // Roles can change while someone is signed in: re-read on every load.
  useEffect(() => {
    getMe()
      .then(setAdmin)
      .catch((err) => {
        if (err?.response?.status === 403) clearAuth();
        // Server unreachable: fall back to the role saved at sign-in.
        else markAccessChecked();
      });
  }, [setAdmin, clearAuth, markAccessChecked]);
  const drivers = useDriverStore((s) => s.drivers);
  const pendingRides = useRideStore((s) => s.pendingRides);
  const navigate = useNavigate();
  const location = useLocation();
  const [query, setQuery] = useState('');

  const onlineDrivers = drivers.filter((d) => d.status === 'online').length;
  // The live map fills the panel edge to edge; every other page is padded.
  const fullBleed = location.pathname === '/live-map';

  const handleLogout = async () => {
    try {
      await logout();
    } finally {
      clearAuth();
    }
  };

  const q = query.trim().toLowerCase();
  const groups = navGroups
    .map((g) => ({ ...g, items: g.items.filter((i) => can(...i.perms) && (!q || i.label.toLowerCase().includes(q))) }))
    .filter((g) => g.items.length > 0);

  return (
    <HeaderSlotProvider>
      <div style={{ display: 'flex', height: '100vh', overflow: 'hidden', padding: 12, gap: 12, background: '#E9EBEF' }}>
        {/* Sidebar */}
        <aside
          className="sidebar-scroll"
          style={{
            width: 268,
            flexShrink: 0,
            background: 'var(--sidebar-bg)',
            borderRadius: 'var(--border-radius-lg)',
            display: 'flex',
            flexDirection: 'column',
            padding: '22px 18px 18px',
            overflowY: 'auto',
          }}
        >
          {/* Logo */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '0 8px 22px' }}>
            <div
              style={{
                width: 34,
                height: 34,
                borderRadius: '50%',
                background: 'var(--color-primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#fff',
              }}
            >
              <Icon name="rides" size={19} strokeWidth={2} />
            </div>
            <div style={{ color: '#fff', fontWeight: 600, fontSize: 19, letterSpacing: '0.04em' }}>SABI RIDE</div>
          </div>

          {/* Menu search */}
          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              background: 'var(--sidebar-input)',
              borderRadius: 'var(--border-radius-pill)',
              padding: '0 16px',
              height: 46,
              color: 'var(--sidebar-muted)',
              marginBottom: 8,
            }}
          >
            <Icon name="search" size={18} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search menu…"
              style={{
                flex: 1,
                background: 'transparent',
                border: 'none',
                outline: 'none',
                color: '#fff',
                font: 'inherit',
                fontSize: 15,
              }}
            />
          </label>

          {/* Nav */}
          <nav style={{ flex: 1 }}>
            {groups.map((group) => (
              <div key={group.title}>
                <div style={{ fontSize: 13, color: 'var(--sidebar-muted)', padding: '12px 16px 5px' }}>{group.title}</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  {group.items.map((item) => (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.to === '/'}
                      className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
                    >
                      <Icon name={item.icon} />
                      {item.label}
                      {item.soon && <span className="soon">Soon</span>}
                    </NavLink>
                  ))}
                </div>
              </div>
            ))}
            {/* Who is signed in, with log out beside it */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 8px 0 16px', borderTop: '1px solid #1C1C1E', marginTop: 12 }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ color: '#fff', fontSize: 14, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{admin?.name || admin?.email || 'Signed in'}</div>
                <div style={{ color: 'var(--sidebar-muted)', fontSize: 12 }}>{admin?.isSuperuser ? 'Superuser' : admin?.role?.name ?? 'No role yet'}</div>
              </div>
              <button
                onClick={handleLogout}
                title="Log out"
                aria-label="Log out"
                style={{ width: 38, height: 38, borderRadius: '50%', border: '1px solid #2A2A2D', background: 'transparent', color: 'var(--sidebar-text)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
              >
                <Icon name="logout" size={18} />
              </button>
            </div>
          </nav>

          {/* Live operations card */}
          {canLive && <div
            style={{
              marginTop: 14,
              borderRadius: 'var(--border-radius-md)',
              background: 'linear-gradient(140deg, #16C46B 0%, #0B9A52 100%)',
              padding: '14px 16px',
              color: '#fff',
              position: 'relative',
              overflow: 'hidden',
            }}
          >
            <div style={{ position: 'absolute', right: -30, bottom: -30, width: 120, height: 120, borderRadius: '50%', border: '18px solid rgba(255,255,255,0.12)' }} />
            <div style={{ fontSize: 16, fontWeight: 500 }}>Live right now</div>
            <div style={{ display: 'flex', gap: 18, margin: '6px 0 10px' }}>
              <div>
                <div style={{ fontSize: 20, fontWeight: 600 }}>{onlineDrivers}</div>
                <div style={{ fontSize: 12, opacity: 0.85 }}>drivers online</div>
              </div>
              <div>
                <div style={{ fontSize: 20, fontWeight: 600 }}>{pendingRides.length}</div>
                <div style={{ fontSize: 12, opacity: 0.85 }}>waiting rides</div>
              </div>
            </div>
            <button
              onClick={() => navigate('/live-map')}
              style={{
                position: 'relative',
                background: '#fff',
                color: '#111',
                border: 'none',
                borderRadius: 'var(--border-radius-pill)',
                padding: '7px 14px',
                font: 'inherit',
                fontSize: 13,
                fontWeight: 500,
                cursor: 'pointer',
              }}
            >
              Open live map
            </button>
          </div>}
        </aside>

        {/* Main panel */}
        <div
          style={{
            flex: 1,
            minWidth: 0,
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            background: 'var(--color-canvas)',
            borderRadius: 'var(--border-radius-lg)',
          }}
        >
          <TopNav />
          <main className="main-scroll" style={{ flex: 1, overflow: 'auto', padding: fullBleed ? 0 : '0 6px 6px' }}>
            <PageGuard />
          </main>
        </div>
        <ToastContainer />
      </div>
    </HeaderSlotProvider>
  );
}

/**
 * Shows the page only to roles allowed to use it. The server refuses the data
 * anyway; this just explains why instead of showing an empty error.
 */
function PageGuard() {
  const can = useCan();
  const accessChecked = useAuthStore((s) => s.accessChecked);
  const { pathname } = useLocation();
  const item = allNavItems.find((i) => i.to === pathname);
  if (!item || can(...item.perms)) return <Outlet />;
  // The saved role may be out of date; decide once the server has answered.
  if (!accessChecked) return null;

  const firstAllowed = allNavItems.find((i) => can(...i.perms));
  if (pathname === '/' && firstAllowed) return <Navigate to={firstAllowed.to} replace />;

  return (
    <div style={{ padding: '0 18px 24px' }}>
      <section className="card" style={{ padding: 32, maxWidth: 620 }}>
        <h2 className="card-title" style={{ fontSize: 22 }}>
          {firstAllowed ? 'Your role cannot open this page' : 'You have no access yet'}
        </h2>
        <p style={{ color: 'var(--color-text-secondary)', lineHeight: 1.6, marginBottom: 0 }}>
          {firstAllowed
            ? 'Ask a team manager to change your role if you need it.'
            : 'Your account is signed in, but no role has been given to it. Ask a team manager to give you one on the Roles & Access page.'}
        </p>
      </section>
    </div>
  );
}
