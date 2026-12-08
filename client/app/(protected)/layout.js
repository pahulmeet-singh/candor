import { ProtectedRoute } from '@/components/auth/ProtectedRoute';

// 2. Everything below needs a signed-in user.
//    "/" is shared: signed-out visitors see the Home page (components/home/HomePage.js), signed-in users their dashboard.
export default function ProtectedLayout({ children }) {
  return <ProtectedRoute>{children}</ProtectedRoute>;
}
