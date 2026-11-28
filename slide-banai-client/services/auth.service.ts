import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User as FirebaseUser,
} from "firebase/auth";
import { auth } from "@/lib/firebase";
import type { User } from "@shared/schema";

const googleProvider = new GoogleAuthProvider();

/** Build the app's User object from a Firebase user. */
export function firebaseUserToAppUser(
  fbUser: FirebaseUser,
  overrides: Partial<User> = {},
): User {
  return {
    id: 1,
    username:
      fbUser.displayName?.replace(/\s+/g, "").toLowerCase() ||
      fbUser.email?.split("@")[0] ||
      "user",
    email: fbUser.email || "test@test.com",
    name: fbUser.displayName || fbUser.email?.split("@")[0] || "User",
    password: "",
    avatar_url: fbUser.photoURL,
    firebase_uid: fbUser.uid,
    subscription_type: "free",
    credits: 100,
    subscription_expiry: null,
    created_at: new Date(),
    ...overrides,
  };
}

// Sign in with email & password (Firebase Auth)
export async function signInWithEmail(email: string, password: string): Promise<User> {
  try {
    const { user } = await signInWithEmailAndPassword(auth, email, password);
    return firebaseUserToAppUser(user, {
      username: user.displayName || user.email?.split("@")[0] || "user",
      name: user.displayName || "Test User",
    });
  } catch (error: any) {
    console.error("Error signing in with email/password:", error);
    if (error.code === "auth/user-not-found" || error.code === "auth/wrong-password") {
      throw new Error("Invalid email or password. Please try again.");
    }
    if (error.code === "auth/too-many-requests") {
      throw new Error("Too many failed login attempts. Please try again later.");
    }
    throw new Error("Login failed. Please try again.");
  }
}

// Create an account with email & password (Firebase Auth)
export async function registerWithEmail(
  email: string,
  password: string,
  username: string,
  name: string,
): Promise<User> {
  try {
    const { user } = await createUserWithEmailAndPassword(auth, email, password);
    return firebaseUserToAppUser(user, {
      username,
      email: user.email || email,
      name,
      avatar_url: null,
    });
  } catch (error: any) {
    console.error("Error during registration:", error);
    if (error.code === "auth/email-already-in-use") {
      throw new Error("Email already in use. Please login or use a different email.");
    }
    if (error.code === "auth/invalid-email") {
      throw new Error("Invalid email address. Please check and try again.");
    }
    if (error.code === "auth/weak-password") {
      throw new Error("Password is too weak. Please use a stronger password.");
    }
    throw new Error("Registration failed. Please try again.");
  }
}

// Sign in with Google popup (Firebase Auth)
export async function signInWithGoogle(): Promise<User> {
  try {
    const { user } = await signInWithPopup(auth, googleProvider);
    return firebaseUserToAppUser(user, {
      email: user.email || "user@example.com",
      name: user.displayName || "Google User",
    });
  } catch (error: any) {
    console.error("Error during Google sign in:", error);
    if (error.code === "auth/popup-closed-by-user") {
      throw new Error("Sign-in popup was closed. Please try again.");
    }
    if (error.code === "auth/popup-blocked") {
      throw new Error("Sign-in popup was blocked. Please allow popups for this site.");
    }
    throw new Error("Google sign in failed. Please try again.");
  }
}

// Sign out
export async function signOutUser(): Promise<void> {
  try {
    await signOut(auth);
  } catch (error) {
    console.error("Error signing out:", error);
    throw new Error("Failed to sign out. Please try again.");
  }
}
