"use client";

import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { getAuth, onAuthStateChanged, User } from 'firebase/auth';
import { app, db } from '@/lib/firebase';
import { collection, getDocs, query, where, limit, doc, getDoc } from 'firebase/firestore';
import { registerFcmToken } from '@/lib/fcm';

const auth = getAuth(app);

// "asanikah": Asanikah (Pakistan page) rishta desk only, nothing else in the admin
type UserRole = "candidate" | "worker" | "admin" | "asanikah";

interface AuthContextType {
  user: User | null;
  role: UserRole;
  // Team permissions from user_roles (e.g. "calldesk"); always empty for non-workers
  permissions: string[];
  loading: boolean;
}

const AuthContext = createContext<AuthContextType>({ user: null, role: "candidate", permissions: [], loading: true });

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<UserRole>("candidate");
  const [permissions, setPermissions] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setUser(user);
      setPermissions([]);
      if (user) registerFcmToken(user.uid).catch(() => {});
      if (!user?.email) {
        setRole("candidate");
        setLoading(false);
        return;
      }

      try {
        const emailLower = user.email.toLowerCase();

        // Prefer lookup by uid
        const roleDoc = await getDoc(doc(db, "user_roles", user.uid));
        if (roleDoc.exists()) {
          const data = roleDoc.data() as { role?: UserRole; permissions?: unknown };
          if (data.role === "admin" || data.role === "worker" || data.role === "candidate" || data.role === "asanikah") {
            setRole(data.role);
            if (Array.isArray(data.permissions)) setPermissions(data.permissions.filter((p): p is string => typeof p === "string"));
            setLoading(false);
            return;
          }
        }

        // Fallback to legacy email lookup
        const roleSnap = await getDocs(
          query(collection(db, "user_roles"), where("email", "==", emailLower), limit(1))
        );

        if (!roleSnap.empty) {
          const data = roleSnap.docs[0].data() as { role?: UserRole };
          if (data.role === "admin" || data.role === "worker" || data.role === "candidate") {
            setRole(data.role);
            setLoading(false);
            return;
          }
        }

        // Fallback: treat jodohmu.com emails as worker, specific admin email as admin
        if (emailLower === "admin@jodohmu.com") {
          setRole("admin");
        } else if (emailLower.endsWith("@jodohmu.com")) {
          setRole("worker");
        } else {
          setRole("candidate");
        }
      } catch (error) {
        console.error("Error fetching user role", error);
        setRole("candidate");
      }

      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  return <AuthContext.Provider value={{ user, role, permissions, loading }}>{children}</AuthContext.Provider>;
};

export const useAuth = () => useContext(AuthContext);
