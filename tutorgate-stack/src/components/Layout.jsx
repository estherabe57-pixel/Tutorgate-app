import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel,
  DropdownMenuSeparator, DropdownMenuTrigger
} from '@/components/ui/dropdown-menu';
import { Menu, LayoutGrid, LogOut, User as UserIcon } from 'lucide-react';

const LOGO_URL = 'https://base44.app/api/apps/6af202025e65e7c4c774a5a1/files/mp/public/6af202025e65e7c4c774a5a1/46ec93238738851681e97ec647a66923_tutorgate-logo.jpg';
const LOGO_DARK_URL = 'https://media.base44.com/images/public/6af202025e65e7c4c774a5a1/2cf877ed85737b6e531a0f9c1a4a6f38_generated_image.png';

const NAV = [
  { to: '/tutors', label: 'Find a tutor' },
  { to: '/test-my-ward', label: 'Test My Ward' },
  { to: '/resources', label: 'Resources' },
  { to: '/messages', label: 'Messages' },
];

function Brand({ dark = false }) {
  const [ok, setOk] = useState(true);
  const src = dark ? LOGO_DARK_URL : LOGO_URL;
  return (
    <Link to="/" className="flex items-center gap-2 group">
      <span className={`inline-flex shrink-0 items-center isolate ${dark ? '' : 'bg-primary-50'}`}>
        <img
          src={src}
          alt="TutorGate — learn, grow, succeed"
          onError={() => setOk(false)}
          className={`h-11 w-auto object-contain transition-transform duration-300 group-hover:-rotate-1 sm:h-12 ${ok ? (dark ? '' : 'mix-blend-darken') : 'hidden'}`}
        />
      </span>
      {!ok && <span className={`font-heading text-app-name font-semibold tracking-tight ${dark ? 'text-primary-100' : 'text-primary'}`}>TutorGate</span>}
    </Link>
  );
}

export default function Layout() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const navItems = user?.role === 'admin' ? [...NAV, { to: '/admin', label: 'Admin' }] : NAV;
  const mobileItems = [...navItems, { to: '/dashboard', label: 'Dashboard' }, { to: '/account', label: 'Account' }];

  const linkClass = ({ isActive }) =>
    `relative px-3 py-2 text-sm font-medium transition-colors rounded-full ${
      isActive ? 'text-primary-900 bg-primary-100' : 'text-foreground/70 hover:text-primary'
    }`;

  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur-xl">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Brand />
          <nav className="hidden items-center gap-1 md:flex">
            {navItems.map((item) => (
              <NavLink key={item.to} to={item.to} className={linkClass}>{item.label}</NavLink>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <Button asChild variant="ghost" className="hidden rounded-full text-primary hover:text-primary/80 sm:inline-flex">
              <Link to="/dashboard"><LayoutGrid className="mr-2 h-4 w-4" />Dashboard</Link>
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="grid h-10 w-10 place-items-center rounded-full bg-primary-100 font-heading text-sm font-semibold text-primary-900 focus-ring">
                  {(user?.full_name || user?.email || 'U').slice(0, 1).toUpperCase()}
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56 rounded-2xl">
                <DropdownMenuLabel className="font-normal">
                  <p className="truncate text-sm font-medium">{user?.full_name || 'Your account'}</p>
                  <p className="truncate text-xs text-muted-foreground">{user?.email}</p>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => navigate('/account')}>
                  <UserIcon className="mr-2 h-4 w-4" />Account & contact details
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => navigate('/dashboard')}>
                  <LayoutGrid className="mr-2 h-4 w-4" />Dashboard
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => base44.auth.logout('/login')}>
                  <LogOut className="mr-2 h-4 w-4" />Log out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <Sheet open={open} onOpenChange={setOpen}>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className="rounded-full text-primary hover:text-primary/80 md:hidden" aria-label="Open menu">
                  <Menu className="h-5 w-5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="right" className="w-72 bg-background">
                <div className="mt-8 flex flex-col gap-1">
                  {mobileItems.map((item) => (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      onClick={() => setOpen(false)}
                      className={({ isActive }) =>
                        `rounded-xl px-4 py-3 text-sm font-medium ${isActive ? 'bg-secondary text-primary' : 'text-foreground/80'}`
                      }
                    >
                      {item.label}
                    </NavLink>
                  ))}
                </div>
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="mt-16 border-t border-border/70 bg-card/60">
        <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-3">
          <div>
            <Brand />
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-muted-foreground">
              Verified home tutors, term-aligned exam practice and NaCCA curriculum resources for Ghanaian families.
            </p>
          </div>
          <div className="text-sm">
            <p className="mb-3 font-heading text-base font-semibold">Explore</p>
            <ul className="space-y-2 text-muted-foreground">
              <li><Link to="/tutors" className="hover:text-foreground">Find a home tutor</Link></li>
              <li><Link to="/test-my-ward" className="hover:text-foreground">Test My Ward exams</Link></li>
              <li><Link to="/resources" className="hover:text-foreground">Curriculum resources</Link></li>
            </ul>
          </div>
          <div className="text-sm">
            <p className="mb-3 font-heading text-base font-semibold">For tutors</p>
            <ul className="space-y-2 text-muted-foreground">
              <li><Link to="/tutor/apply" className="hover:text-foreground">Apply as a tutor</Link></li>
              <li><Link to="/account" className="hover:text-foreground">Contact details</Link></li>
            </ul>
          </div>
        </div>
        <div className="border-t border-border/70 px-4 py-5 text-center text-xs text-muted-foreground">
          © {new Date().getFullYear()} TutorGate GH. Curriculum references follow the NaCCA Standards-Based Curriculum.
        </div>
      </footer>
    </div>
  );
}
