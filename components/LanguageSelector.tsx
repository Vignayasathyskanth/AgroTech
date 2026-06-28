"use client";

import { Languages, Sprout } from "lucide-react";
import { useStore } from "@/store/useStore";
import { LANGUAGES } from "@/lib/languages";
import { speakNative } from "@/lib/audio";

export default function LanguageSelector() {
  const { setLanguage, setAudioEnabled } = useStore();

  const handleLanguageSelect = (langCode: string) => {
    setLanguage(langCode);
    setAudioEnabled(true); // Enable audio by default
  };

  const handleSpeak = (text: string, browserCode: string, e: React.MouseEvent) => {
    e.stopPropagation();
    speakNative(text, browserCode);
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 relative z-10">
      <div className="max-w-2xl w-full bg-white/80 backdrop-blur-xl border border-white/50 rounded-3xl shadow-2xl p-6 sm:p-8">
        
        {/* Logo and Brand Header */}
        <div className="text-center mb-6 sm:mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-linear-to-br from-green-500 to-emerald-600 rounded-2xl mb-3 shadow-lg shadow-green-500/20">
            <Sprout className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-transparent bg-clip-text bg-linear-to-r from-green-700 to-emerald-800">
            AgroTech
          </h1>
          <p className="text-xs sm:text-sm text-emerald-800/80 font-medium mt-1">
            Select Your Language
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
          {LANGUAGES.map((lang) => (
            <div
              key={lang.code}
              className="group relative bg-white/90 border-2 border-gray-200/60 rounded-xl p-3 sm:p-4 hover:border-green-500 hover:bg-green-50/80 transition-all cursor-pointer shadow-xs hover:shadow-md"
              onClick={() => handleLanguageSelect(lang.code)}
            >
              <div className="text-center">
                <div className="text-lg sm:text-xl font-bold text-gray-800 mb-0.5">
                  {lang.name}
                </div>
                <div className="text-xs text-gray-500 font-medium">{lang.englishName}</div>
              </div>
              
              {/* Speaker icon */}
              <button
                onClick={(e) => handleSpeak(`${lang.name}. ${lang.englishName}`, lang.browserCode, e)}
                className="absolute top-1.5 right-1.5 p-1 rounded-full bg-gray-100 opacity-0 group-hover:opacity-100 hover:bg-green-100 transition-all"
                title="Listen"
                type="button"
              >
                <svg
                  className="w-3.5 h-3.5 text-gray-600"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z"
                  />
                </svg>
              </button>
            </div>
          ))}
        </div>

        <div className="mt-6 sm:mt-8 text-center text-xs sm:text-sm text-emerald-800/80 font-medium">
          <p>
            Agricultural advice in your language
          </p>
        </div>
      </div>
    </div>
  );
}
