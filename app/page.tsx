"use client";

import { useEffect, useState } from "react";
import { useStore } from "@/store/useStore";
import LoginScreen from "@/components/LoginScreen";
import LanguageSelector from "@/components/LanguageSelector";
import Dashboard from "@/components/Dashboard";

export default function Home() {
  const isAuthenticated = useStore((state) => state.isAuthenticated);
  const currentLanguage = useStore((state) => state.currentLanguage);
  const languageSelected = useStore((state) => state.languageSelected);
  const [mounted, setMounted] = useState(false);

  // Handle hydration
  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-green-600 border-t-transparent rounded-full animate-spin mx-auto"></div>
          <p className="mt-4 text-gray-600 font-medium">Loading AgroTech...</p>
        </div>
      </div>
    );
  }

  // 1. Show login screen if user is not authenticated
  if (!isAuthenticated) {
    return <LoginScreen />;
  }

  // 2. Show language selector if user is authenticated but hasn't selected a language yet
  if (!languageSelected || !currentLanguage) {
    return <LanguageSelector />;
  }

  // 3. Show dashboard with all features once logged in and language selected
  return <Dashboard />;
}
