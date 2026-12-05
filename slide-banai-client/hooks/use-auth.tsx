import { createContext, ReactNode, useContext, useEffect, useState } from "react";
import { useQuery, useMutation, UseMutationResult } from "@tanstack/react-query";
import { onAuthStateChanged } from "firebase/auth";
import { User, InsertUser } from "@shared/schema";
import { getQueryFn, apiRequest, queryClient, setReauthHandler } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { auth } from "@/lib/firebase";
import {
  firebaseUserToAppUser,
  registerWithEmail,
  signInWithEmail,
  signInWithGoogle,
  signOutUser,
} from "@/services/auth.service";

type AuthContextType = {
  user: User | null;
  isLoading: boolean;
  error: Error | null;
  loginMutation: UseMutationResult<User, Error, LoginData>;
  logoutMutation: UseMutationResult<void, Error, void>;
  registerMutation: UseMutationResult<User, Error, InsertUser>;
  googleSignInMutation: UseMutationResult<User, Error, void>;
};

type LoginData = {
  username?: string;
  email?: string;
  phone?: string;
  password?: string;
  otp?: string;
  otp_token?: string;
};

export const AuthContext = createContext<AuthContextType | null>(null);

/** Tell the backend (if any) who is logged in. Failures are non-fatal. */
async function syncWithBackend(user: User) {
  await apiRequest("POST", "/api/auth/google", {
    idToken: "mock-development-token-for-testing",
    email: user.email,
    name: user.name,
    photoURL: user.avatar_url,
    uid: user.firebase_uid,
  }, { skipReauth: true });
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const { toast } = useToast();
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  // Firebase is the source of truth for the logged-in user
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser ? firebaseUserToAppUser(fbUser) : null);
      setAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  // If the backend forgets the session (e.g. server restart), API calls that
  // get a 401 re-sync the Firebase login once and retry.
  useEffect(() => {
    if (!firebaseUser) {
      setReauthHandler(null);
      return;
    }
    setReauthHandler(async () => {
      await syncWithBackend(firebaseUser);
      sessionStorage.setItem("lastAuthSync", Date.now().toString());
      return true;
    });
    return () => setReauthHandler(null);
  }, [firebaseUser]);

  // Sync with backend at most once a minute
  useEffect(() => {
    if (!firebaseUser || !authReady) return;
    let active = true;
    const lastSync = sessionStorage.getItem("lastAuthSync");
    const now = Date.now();
    if (!lastSync || now - parseInt(lastSync) > 60_000) {
      (async () => {
        try {
          if (!active) return;
          await syncWithBackend(firebaseUser);
          if (active) {
            sessionStorage.setItem("lastAuthSync", now.toString());
            console.log("Successfully synced Firebase authentication with backend");
          }
        } catch (err) {
          if (active) console.error("Failed to sync authentication with backend:", err);
        }
      })();
    }
    return () => {
      active = false;
    };
  }, [firebaseUser, authReady]);

  const {
    data: backendUser,
    error,
    isLoading: backendLoading,
  } = useQuery<User | null, Error>({
    queryKey: ["/api/user"],
    queryFn: getQueryFn({ on401: "returnNull" }),
    enabled: authReady,
  });

  const user = firebaseUser || backendUser || null;
  const isLoading = !authReady || backendLoading;

  const afterSignIn = async (u: User) => {
    queryClient.setQueryData(["/api/user"], u);
    try {
      await syncWithBackend(u);
    } catch (err) {
      console.warn("Backend auth sync failed:", err);
    }
  };

  const loginMutation = useMutation({
    mutationFn: async (credentials: LoginData) => {
      if (credentials.email && credentials.password) {
        return await signInWithEmail(credentials.email, credentials.password);
      }
      throw new Error("Email and password are required for authentication");
    },
    onSuccess: async (u: User) => {
      await afterSignIn(u);
      toast({ title: "Login successful", description: `Welcome back, ${u.name || u.username}!` });
    },
    onError: (err: Error) => {
      toast({ title: "Login failed", description: err.message, variant: "destructive" });
    },
  });

  const registerMutation = useMutation({
    mutationFn: async (data: InsertUser) => {
      if (data.email && data.password) {
        return await registerWithEmail(
          data.email,
          data.password,
          data.username,
          data.name || data.username,
        );
      }
      throw new Error("Email and password are required for registration");
    },
    onSuccess: async (u: User) => {
      await afterSignIn(u);
      toast({ title: "Registration successful", description: `Welcome, ${u.name || u.username}!` });
    },
    onError: (err: Error) => {
      toast({ title: "Registration failed", description: err.message, variant: "destructive" });
    },
  });

  const logoutMutation = useMutation({
    mutationFn: async () => {
      await signOutUser();
    },
    onSuccess: () => {
      queryClient.setQueryData(["/api/user"], null);
      toast({ title: "Logged out", description: "You have been successfully logged out." });
    },
    onError: (err: Error) => {
      toast({ title: "Logout failed", description: err.message, variant: "destructive" });
      queryClient.setQueryData(["/api/user"], null);
    },
  });

  const googleSignInMutation = useMutation({
    mutationFn: async () => await signInWithGoogle(),
    onSuccess: async (u: User) => {
      await afterSignIn(u);
      toast({ title: "Google sign-in successful", description: `Welcome, ${u.name || u.username}!` });
    },
    onError: (err: Error) => {
      toast({ title: "Google sign-in failed", description: err.message, variant: "destructive" });
    },
  });

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        error,
        loginMutation,
        logoutMutation,
        registerMutation,
        googleSignInMutation,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within an AuthProvider");
  return context;
}
