import React from "react";

interface Props {
  onSelected: () => void;
}

const KeySelection: React.FC<Props> = ({ onSelected }) => {

  const openWebsite = () => {
    window.open("https://osunhive.name.ng","_blank");
  };

  const handleStart = async () => {
    try {
      if (window.aistudio && typeof window.aistudio.openSelectKey === 'function') {
        await window.aistudio.openSelectKey();
      }
    } catch (e) {
      console.error("Error opening API key selection:", e);
    }
    onSelected();
  };

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-6 text-white">

      <div className="max-w-xl w-full bg-slate-900 rounded-3xl p-10 shadow-2xl border border-orange-500/20 text-center backdrop-blur-xl relative overflow-hidden">

        {/* Glow Background Accent */}
        <div className="absolute -top-24 -right-24 w-48 h-48 bg-orange-600/10 rounded-full blur-3xl pointer-events-none"></div>

        {/* Logo */}
        <div className="flex justify-center mb-6">
          <div className="relative flex items-center gap-3">
            <img 
              src="/assets/aistudio/Propic1791120371897_fdd088fa.jpg" 
              alt="Sherif Oyinlola Olajide" 
              className="w-16 h-16 rounded-2xl shadow-xl object-cover border border-orange-500/40"
              referrerPolicy="no-referrer"
            />
            <img 
              src="/assets/aistudio/android-chrome-512x512_3daa8bc1.png" 
              alt="The Osunhive Technology" 
              className="w-16 h-16 rounded-2xl shadow-xl object-cover border border-orange-500/40"
              referrerPolicy="no-referrer"
            />
          </div>
        </div>

        {/* Title */}
        <h1 className="text-3xl font-bold mb-1 font-display">
          Osunhive AI Studio
        </h1>
        <p className="text-xs font-mono text-orange-400 mb-4">osunhive.name.ng</p>

        {/* Subtitle */}
        <p className="text-slate-400 mb-8 text-sm leading-relaxed">
          Created by <strong className="text-white">Sherif Oyinlola Olajide (@Thesheriftech)</strong> for <strong className="text-white">The Osunhive Technology (@TheOsunhiveTech)</strong>.  
          Advanced multimodal AI suite for Veo videos, speech, whiteboard animations, and viral X/Twitter post cards with meme & joke APIs.
        </p>

        {/* CTA Buttons */}
        <div className="space-y-4">

          <button
            onClick={handleStart}
            className="w-full py-4 bg-orange-600 hover:bg-orange-500 transition rounded-xl font-bold uppercase text-xs tracking-widest shadow-lg shadow-orange-600/30 flex items-center justify-center gap-2"
          >
            Start Using osunhive.name.ng
          </button>

          <button
            onClick={openWebsite}
            className="w-full py-4 bg-white/10 hover:bg-white/20 transition rounded-xl font-bold uppercase text-xs tracking-widest"
          >
            Visit Official Website (osunhive.name.ng)
          </button>

        </div>

        {/* Features */}
        <div className="mt-10 text-left">

          <h2 className="text-sm font-bold mb-3 text-white uppercase tracking-wider font-mono">
            Platform Capabilities
          </h2>

          <ul className="space-y-2 text-slate-400 text-xs list-disc list-inside">
            <li>Veo cinematic video & whiteboard/blackboard animation generator</li>
            <li>Multi-speaker voiceover studio with emotions & VTT subtitles</li>
            <li>Meme & Joke Public API integration (no key required)</li>
            <li>Twitter / X card template with real verification badge & bulk JSON API</li>
            <li>Optimized for Google Search Engine Optimisation (SEO)</li>
          </ul>

        </div>

        {/* Social Media */}
        <div className="mt-10 border-t border-slate-800 pt-6">

          <p className="text-xs text-slate-500 mb-4 uppercase tracking-widest font-mono">
            Connect With Us
          </p>

          <div className="grid grid-cols-2 gap-3">

            <a
              href="https://www.facebook.com/osunhive.name.ng"
              target="_blank"
              rel="noreferrer"
              className="bg-slate-800 hover:bg-slate-700 rounded-lg py-3 text-blue-400 font-bold text-xs text-center transition-colors"
            >
              Facebook
            </a>

            <a
              href="https://t.me/Osunhive"
              target="_blank"
              rel="noreferrer"
              className="bg-slate-800 hover:bg-slate-700 rounded-lg py-3 text-cyan-400 font-bold text-xs text-center transition-colors"
            >
              Telegram
            </a>

            <a
              href="https://youtube.com/@osunhive_official"
              target="_blank"
              rel="noreferrer"
              className="bg-slate-800 hover:bg-slate-700 rounded-lg py-3 text-red-400 font-bold text-xs text-center transition-colors"
            >
              YouTube
            </a>

            <a
              href="https://wa.me/2349076129380"
              target="_blank"
              rel="noreferrer"
              className="bg-slate-800 hover:bg-slate-700 rounded-lg py-3 text-emerald-400 font-bold text-xs text-center transition-colors"
            >
              WhatsApp
            </a>

          </div>

        </div>

        {/* Footer */}
        <div className="mt-10 text-[11px] text-slate-500 uppercase tracking-widest font-mono">
          Sherif Oyinlola Olajide (@Thesheriftech) · The Osunhive Technology (@TheOsunhiveTech)
        </div>

      </div>

    </div>
  );
};

export default KeySelection;
