import FlexibleShell from '@/components/layout/FlexibleShell';

// 4. Open to everyone (Contact us): inside the app when signed in, with a public header when not.
export default function OpenLayout({ children }) {
  return <FlexibleShell>{children}</FlexibleShell>;
}
