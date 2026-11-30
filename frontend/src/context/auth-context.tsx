"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

import { useRouter } from "next/navigation";
import axios from "axios";

import api, { initializeCsrf } from "@/lib/axios";

export interface StaffUser {
  id: number;
  username: string;
  email: string;
  is_staff: boolean;
}

interface AuthContextType {
  user: StaffUser | null;
  isLoading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter();

  const [user, setUser] = useState<StaffUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;

    const checkAuthentication = async () => {
      try {
        // 1. Check authenticated user
        const res = await api.get("/auth/me/");

        if (!active) return;

        setUser(res.data);
      } catch (error) {
        if (!axios.isAxiosError(error)) {
          if (active) router.replace("/login");
          return;
        }

        // 2. Refresh expired access token
        if (error.response?.status === 401) {
          try {
            await initializeCsrf();

            await api.post("/auth/token/refresh/");

            // 3. Verify refreshed token
            const res = await api.get("/auth/me/");

            if (!active) return;

            setUser(res.data);
          } catch {
            if (active) router.replace("/login");
          }
        } else {
          if (active) router.replace("/login");
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    };

    checkAuthentication();

    return () => {
      active = false;
    };
  }, [router]);

  return (
    <AuthContext.Provider value={{ user, isLoading }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }

  return context;
}

// What have we achieved?
// - AuthProvider: owns the authentication state.
// - user: stores the authenticated user's information.
// - isLoading: tracks authentication verification.
// - useAuth(): allows other components to access the user.
