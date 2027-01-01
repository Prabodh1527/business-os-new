import { AuthProvider } from "@/context/AuthProvider";

export default function AppAuthProvider({ children }) {
  return <AuthProvider>{children}</AuthProvider>;
}
