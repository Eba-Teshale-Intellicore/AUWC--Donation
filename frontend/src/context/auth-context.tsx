"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

import { usePathname, useRouter } from "next/navigation";

import axios from "axios";

import api, { initializeCsrf } from "@/lib/axios";

interface CurrentUserResponse {
  id: number;
  username: string;
  email: string;
  is_staff: boolean;
  is_superuser: boolean;
}

export interface StaffUser {
  id: number;
  username: string;
  email: string;
  is_staff: boolean;
  is_superuser: boolean;
}

interface AuthContextType {
  user: StaffUser | null;
  isLoading: boolean;
  setAuthenticatedUser: (user: StaffUser | null) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();

  const [user, setUser] = useState<StaffUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    // Authentication checks are only needed for dashboard routes.
    const isDashboardRoute =
      pathname === "/dashboard" || pathname.startsWith("/dashboard/");

    if (!isDashboardRoute) {
      setIsLoading(false);

      return () => {
        active = false;
      };
    }
    setIsLoading(true);

    const checkAuthentication = async () => {
      try {
        // 1. Detect a browser reload.
        const nav = performance.getEntriesByType("navigation")[0] as
          | PerformanceNavigationTiming
          | undefined;

        if (nav?.type === "reload") {
          router.replace("/login");
          return;
        }

        // 2. Check authenticated user.
        const res = await api.get<CurrentUserResponse>("/auth/me/");

        if (!active) return;

        // 3. Only allow staff users.
        if (!res.data.is_staff) {
          router.replace("/login");
          return;
        }

        setUser(res.data);
      } catch (error) {
        if (!axios.isAxiosError(error)) {
          if (active) router.replace("/login");
          return;
        }

        // 4. Refresh expired access token.
        if (error.response?.status === 401) {
          try {
            await initializeCsrf();
            await api.post("/auth/token/refresh/");

            const res = await api.get<CurrentUserResponse>("/auth/me/");

            if (!active) return;

            if (!res.data.is_staff) {
              router.replace("/login");
              return;
            }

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
  }, [pathname, router]);

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        setAuthenticatedUser: setUser,
      }}
    >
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
