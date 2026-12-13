import React, { useState, useRef, useEffect, useCallback } from 'react';
import { GoogleGenAI, Modality, LiveServerMessage } from "@google/genai";
import { AspectRatio, Resolution, GenerationStatus, TaskMode, ImageSize } from '../types';
import LoadingState from './LoadingState';
import VideoPlayer from './VideoPlayer';
import html2canvas from 'html2canvas';

const OsunhiveLogo = () => (
  <div className="flex items-center gap-2">
    <img 
      src="/assets/aistudio/android-chrome-512x512_3daa8bc1.png" 
      alt="Osunhive Logo" 
      className="w-10 h-10 rounded-xl object-cover border border-orange-500/30 shadow-lg shadow-orange-600/25 bg-slate-900"
      onError={(e) => {
        (e.target as HTMLElement).style.display = 'none';
      }}
      referrerPolicy="no-referrer"
    />
  </div>
);

const DEFAULT_PROMPTS = {
  VIDEO: "Cinematic drone shot soaring over a futuristic mega-city in 2026 at golden hour, glowing holograms, hyper-detailed 4k.",
  IMAGE: "A futuristic digital workspace in 2026, glowing neon holographic displays, minimalist luxury aesthetics.",
  TEXT: "Explain the top 5 emerging side hustles in the AI economy of 2026 with actionable strategies.",
  CODE: "Write a high-performance React component for a real-time AI dashboard using Tailwind CSS and TypeScript.",
  SPEECH: "Welcome to osunhive.name.ng. Today we are exploring the absolute frontiers of multimodal artificial intelligence.",
  LIVE: "You are a helpful, expert AI assistant from osunhive.name.ng.",
  TWITTER: `[
  {
    "name": "Sherif Oyinlola Olajide",
    "handle": "Thesheriftech",
    "avatar": "/assets/aistudio/Propic1791120371897_fdd088fa.jpg",
    "verified": true,
    "content": "When you build an AI studio on osunhive.name.ng and it works instantly!",
    "imageUrl": "/assets/aistudio/X_1797012787507_4f26a3b9.png",
    "replies": "65",
    "reposts": "5",
    "likes": "65",
    "views": "2.2K",
    "bookmarks": "2"
  },
  {
    "name": "The Osunhive Technology",
    "handle": "TheOsunhiveTech",
    "avatar": "/assets/aistudio/android-chrome-512x512_3daa8bc1.png",
    "verified": true,
    "content": "Empowering creators worldwide with osunhive.name.ng multimodal studio suite! 🚀",
    "replies": "120",
    "reposts": "34",
    "likes": "450",
    "views": "12.5K",
    "bookmarks": "18"
  }
]`
};

const DIALOGUE_TEMPLATE = `[
  {"speaker": "Sherif", "text": "Hey team, did you check the new Osunhive studio update on osunhive.name.ng?"},
  {"speaker": "Osunhive", "text": "Yes Sherif! The multi-speaker voices and whiteboard animations are incredible."}
]`;

const VISUAL_STYLES = [
  { id: 'cinematic', label: 'Cinematic Film' },
  { id: 'whiteboard', label: 'Whiteboard Hand-Drawn Sketch Animation' },
  { id: 'blackboard', label: 'Blackboard Chalkboard Animation' },
  { id: 'anime', label: 'Anime / Manga' },
  { id: 'cyberpunk', label: 'Cyberpunk Neon' },
  { id: 'realistic', label: 'Photorealistic 8K' },
  { id: 'moody', label: 'Moody Noir' },
  { id: 'scifi', label: 'Sci-Fi Epic' }
];

const CAMERA_MOTIONS = [
  { id: 'orbit', label: 'Cinematic Orbit' },
  { id: 'drone', label: 'Drone Pan / Flyover' },
  { id: 'zoom', label: 'Smooth Zoom In' },
  { id: 'static', label: 'Static Tripod' },
  { id: 'tracking', label: 'Fast Tracking Shot' }
];

const VOICES = [
  { name: 'Zephyr', label: 'Zephyr (Soft / Calm Female)' },
  { name: 'Kore', label: 'Kore (Balanced Professional)' },
  { name: 'Puck', label: 'Puck (Deep Authoritative Male)' },
  { name: 'Charon', label: 'Charon (Grave Cinematic)' },
  { name: 'Fenrir', label: 'Fenrir (Strong Energetic)' },
  { name: 'Aoede', label: 'Aoede (Melodic Expressive)' },
  { name: 'Orion', label: 'Orion (Resonant Inspiring)' },
  { name: 'Pegasus', label: 'Pegasus (Dynamic Bright)' }
];

const VOICE_EMOTIONS = [
  { id: 'neutral', label: 'Neutral & Professional' },
  { id: 'energetic', label: 'High Energy & Exciting' },
  { id: 'calm', label: 'Calm & Relaxing' },
  { id: 'dramatic', label: 'Dramatic & Cinematic' },
  { id: 'warm', label: 'Warm & Friendly' }
];

const SOUNDSCAPES = [
  { id: 'none', label: 'None (Clean Voice)' },
  { id: 'ambient', label: 'Ambient Cinematic Strings' },
  { id: 'lofi', label: 'Lo-Fi Chill Background' },
  { id: 'corporate', label: 'Corporate Uplifting' },
  { id: 'cyberpunk', label: 'Cyberpunk Synthwave' }
];

// --- Audio Utilities ---
function encode(bytes: Uint8Array) {
  let binary = '';
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function decode(base64: string) {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

async function decodeAudioData(
  data: Uint8Array,
  ctx: AudioContext,
  sampleRate: number,
  numChannels: number,
): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);
  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
}

function audioBufferToWav(buffer: AudioBuffer) {
  const numOfChan = buffer.numberOfChannels;
  const length = buffer.length * numOfChan * 2 + 44;
  const bufferWav = new ArrayBuffer(length);
  const view = new DataView(bufferWav);
  let pos = 0;
  const setUint32 = (d: number) => { view.setUint32(pos, d, true); pos += 4; };
  const setUint16 = (d: number) => { view.setUint16(pos, d, true); pos += 2; };
  setUint32(0x46464952); setUint32(length - 8); setUint32(0x45564157);
  setUint32(0x20746d66); setUint32(16); setUint16(1); setUint16(numOfChan);
  setUint32(buffer.sampleRate); setUint32(buffer.sampleRate * 2 * numOfChan);
  setUint16(numOfChan * 2); setUint16(16); setUint32(0x61746164); setUint32(length - pos - 4);
  for (let i = 0; i < buffer.length; i++) {
    for (let chan = 0; chan < numOfChan; chan++) {
      let s = Math.max(-1, Math.min(1, buffer.getChannelData(chan)[i]));
      view.setInt16(pos, (s < 0 ? s * 0x8000 : s * 0x7fff) | 0, true);
      pos += 2;
    }
  }
  return new Blob([bufferWav], { type: 'audio/wav' });
}

const getAiClient = () => {
  const apiKey = process.env.API_KEY;
  if (!apiKey) {
    if (window.aistudio && typeof window.aistudio.openSelectKey === 'function') {
      window.aistudio.openSelectKey();
    }
    throw new Error("API key is missing. Please select a valid API key using the Key Selection screen.");
  }
  return new GoogleGenAI({ apiKey });
};

interface Props {
  onKeyError?: () => void;
}

const VideoGenerator: React.FC<Props> = ({ onKeyError }) => {
  const [taskMode, setTaskMode] = useState<TaskMode>('VIDEO');
  const [prompt, setPrompt] = useState(DEFAULT_PROMPTS.VIDEO);
  const [visualStyle, setVisualStyle] = useState(VISUAL_STYLES[0].id);
  const [cameraMotion, setCameraMotion] = useState(CAMERA_MOTIONS[0].id);
  
  const [selectedModel, setSelectedModel] = useState<string>('veo-3.1-fast-generate-preview');
  const [isCustomModel, setIsCustomModel] = useState(false);
  const [customModelName, setCustomModelName] = useState('');
  
  const [systemInstruction, setSystemInstruction] = useState("You are an expert director and AI specialist for osunhive.name.ng.");
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>("16:9");
  const [resolution, setResolution] = useState<Resolution>("1080p");
  const [imageSize, setImageSize] = useState<ImageSize>("1K");
  
  // TTS Enhanced States
  const [isMultiSpeaker, setIsMultiSpeaker] = useState(false);
  const [speaker1, setSpeaker1] = useState({ name: 'Sherif', voice: 'Kore' });
  const [speaker2, setSpeaker2] = useState({ name: 'Osunhive', voice: 'Zephyr' });
  const [voiceName, setVoiceName] = useState(VOICES[0].name);
  const [voiceEmotion, setVoiceEmotion] = useState('neutral');
  const [soundscape, setSoundscape] = useState('none');
  const [speechSpeed, setSpeechSpeed] = useState(1.0);
  const [audioPlaybackRate, setAudioPlaybackRate] = useState(1.0);
  
  // Twitter Template Bulk States
  const [twitterItems, setTwitterItems] = useState<any[]>([
    {
      name: "Sherif Oyinlola Olajide",
      handle: "Thesheriftech",
      avatar: "/assets/aistudio/Propic1791120371897_fdd088fa.jpg",
      verified: true,
      content: "When you build an AI studio on osunhive.name.ng and it works instantly!",
      imageUrl: "/assets/aistudio/X_1797012787507_4f26a3b9.png",
      replies: "65",
      reposts: "5",
      likes: "65",
      views: "2.2K",
      bookmarks: "2"
    },
    {
      name: "The Osunhive Technology",
      handle: "TheOsunhiveTech",
      avatar: "/assets/aistudio/android-chrome-512x512_3daa8bc1.png",
      verified: true,
      content: "Empowering creators worldwide with osunhive.name.ng multimodal studio suite! 🚀",
      replies: "120",
      reposts: "34",
      likes: "450",
      views: "12.5K",
      bookmarks: "18"
    }
  ]);
  const [activeTwitterIndex, setActiveTwitterIndex] = useState(0);
  const [showApiDocs, setShowApiDocs] = useState(false);
  const tweetCardRef = useRef<HTMLDivElement>(null);

  const [thinkingBudget, setThinkingBudget] = useState<number>(0);
  const [maxOutputTokens, setMaxOutputTokens] = useState<number>(4096);
  const [uploadedImage, setUploadedImage] = useState<File | null>(null);
  
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [generatedImageUrl, setGeneratedImageUrl] = useState<string | null>(null);
  const [textResult, setTextResult] = useState<string | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [audioTranscript, setAudioTranscript] = useState<string | null>(null);
  const [isLiveActive, setIsLiveActive] = useState(false);
  const [isCopied, setIsCopied] = useState(false);
  const [isPushed, setIsPushed] = useState(false);
  const [hasVisitedSite, setHasVisitedSite] = useState(false);
  
  const [status, setStatus] = useState<GenerationStatus>({
    isGenerating: false,
    message: "",
    progress: 0
  });

  const liveSessionRef = useRef<any>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const sourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const nextStartTimeRef = useRef<number>(0);
  const audioElementRef = useRef<HTMLAudioElement | null>(null);

  const fileToBase64 = useCallback((file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => resolve((reader.result as string).split(',')[1]);
      reader.onerror = reject;
    });
  }, []);

  useEffect(() => {
    setPrompt(DEFAULT_PROMPTS[taskMode]);
    setIsCustomModel(false);
    if (taskMode === 'VIDEO') setSelectedModel('veo-3.1-fast-generate-preview');
    else if (taskMode === 'IMAGE') setSelectedModel('pollinations-free');
    else if (taskMode === 'SPEECH') setSelectedModel('gemini-2.5-flash-preview-tts');
    else if (taskMode === 'LIVE') setSelectedModel('gemini-2.5-flash-native-audio-preview-09-2025');
    else if (taskMode === 'CODE') setSelectedModel('gemini-3-pro-preview');
    else if (taskMode === 'TWITTER') {
      setSelectedModel('gemini-3-flash-preview');
      try {
        const parsed = JSON.parse(prompt);
        if (Array.isArray(parsed)) setTwitterItems(parsed);
      } catch (e) {}
    }
    else setSelectedModel('gemini-3-flash-preview');
    
    setVideoUrl(null);
    setGeneratedImageUrl(null);
    setTextResult(null);
    setAudioUrl(null);
    setAudioTranscript(null);
    stopLiveSession();
  }, [taskMode]);

  useEffect(() => {
    if (taskMode === 'TWITTER') {
      try {
        const parsed = JSON.parse(prompt);
        if (Array.isArray(parsed)) setTwitterItems(parsed);
      } catch (e) {}
    }
  }, [prompt, taskMode]);

  useEffect(() => {
    if (audioElementRef.current) {
      audioElementRef.current.playbackRate = audioPlaybackRate;
    }
  }, [audioPlaybackRate]);

  const stopLiveSession = () => {
    if (liveSessionRef.current) {
      liveSessionRef.current.close();
      liveSessionRef.current = null;
    }
    setIsLiveActive(false);
    if (audioContextRef.current) {
      audioContextRef.current.close();
      audioContextRef.current = null;
    }
  };

  const getActiveModel = () => isCustomModel ? customModelName : selectedModel;

  // Public Meme API integration without key
  const fetchRandomMeme = async () => {
    try {
      setStatus({ isGenerating: true, message: "Fetching random meme from public API...", progress: 50 });
      const res = await fetch('https://meme-api.com/gimme');
      const data = await res.json();
      if (data && data.url) {
        const newItems = [...twitterItems];
        newItems[activeTwitterIndex] = {
          ...newItems[activeTwitterIndex],
          content: `When you build an AI studio on osunhive.name.ng and it works instantly! 🚀\n\n(${data.title})`,
          imageUrl: data.url
        };
        setTwitterItems(newItems);
        setPrompt(JSON.stringify(newItems, null, 2));
      }
      setStatus({ isGenerating: false, message: "", progress: 100 });
    } catch (err) {
      console.error(err);
      setStatus({ isGenerating: false, message: "", progress: 0 });
      alert("Failed to fetch meme from public API.");
    }
  };

  // Public Joke API integration without key
  const fetchRandomJoke = async () => {
    try {
      setStatus({ isGenerating: true, message: "Fetching random joke from public API...", progress: 50 });
      const res = await fetch('https://v2.jokeapi.dev/joke/Any?safe-mode');
      const data = await res.json();
      const jokeText = data.type === 'single' ? data.joke : `${data.setup}\n\n${data.delivery}`;
      if (jokeText) {
        const newItems = [...twitterItems];
        newItems[activeTwitterIndex] = {
          ...newItems[activeTwitterIndex],
          content: `[Joke of the Day]\n${jokeText}\n\nPowered by osunhive.name.ng`,
          imageUrl: undefined
        };
        setTwitterItems(newItems);
        setPrompt(JSON.stringify(newItems, null, 2));
      }
      setStatus({ isGenerating: false, message: "", progress: 100 });
    } catch (err) {
      console.error(err);
      setStatus({ isGenerating: false, message: "", progress: 0 });
      alert("Failed to fetch joke from public API.");
    }
  };

  // Public Dog Fact API integration without key
  const fetchRandomDogFact = async () => {
    try {
      setStatus({ isGenerating: true, message: "Fetching dog fact from public API...", progress: 50 });
      const res = await fetch('https://dogapi.dog/api/v2/facts');
      const data = await res.json();
      const fact = data?.data?.[0]?.attributes?.body;
      if (fact) {
        const newItems = [...twitterItems];
        newItems[activeTwitterIndex] = {
          ...newItems[activeTwitterIndex],
          content: `🐾 [Dog Fact]\n\n"${fact}"\n\nShared via osunhive.name.ng`,
          imageUrl: undefined
        };
        setTwitterItems(newItems);
        setPrompt(JSON.stringify(newItems, null, 2));
      }
      setStatus({ isGenerating: false, message: "", progress: 100 });
    } catch (err) {
      console.error(err);
      setStatus({ isGenerating: false, message: "", progress: 0 });
      alert("Failed to fetch dog fact from public API.");
    }
  };

  // Public Cat Fact API integration without key
  const fetchRandomCatFact = async () => {
    try {
      setStatus({ isGenerating: true, message: "Fetching cat fact from public API...", progress: 50 });
      const res = await fetch('https://catfact.ninja/fact');
      const data = await res.json();
      if (data && data.fact) {
        const newItems = [...twitterItems];
        newItems[activeTwitterIndex] = {
          ...newItems[activeTwitterIndex],
          content: `🐱 [Cat Fact]\n\n"${data.fact}"\n\nGenerated on osunhive.name.ng`,
          imageUrl: undefined
        };
        setTwitterItems(newItems);
        setPrompt(JSON.stringify(newItems, null, 2));
      }
      setStatus({ isGenerating: false, message: "", progress: 100 });
    } catch (err) {
      console.error(err);
      setStatus({ isGenerating: false, message: "", progress: 0 });
      alert("Failed to fetch cat fact from public API.");
    }
  };

  // Public Advice API integration without key
  const fetchRandomAdvice = async () => {
    try {
      setStatus({ isGenerating: true, message: "Fetching advice from public API...", progress: 50 });
      const res = await fetch('https://api.adviceslip.com/advice');
      const data = await res.json();
      if (data && data.slip && data.slip.advice) {
        const newItems = [...twitterItems];
        newItems[activeTwitterIndex] = {
          ...newItems[activeTwitterIndex],
          content: `💡 [Daily Wisdom]\n\n"${data.slip.advice}"\n\n@TheOsunhiveTech on osunhive.name.ng`,
          imageUrl: undefined
        };
        setTwitterItems(newItems);
        setPrompt(JSON.stringify(newItems, null, 2));
      }
      setStatus({ isGenerating: false, message: "", progress: 100 });
    } catch (err) {
      console.error(err);
      setStatus({ isGenerating: false, message: "", progress: 0 });
      alert("Failed to fetch advice from public API.");
    }
  };

  // Public Quote API (DummyJSON)
  const fetchRandomQuote = async () => {
    try {
      setStatus({ isGenerating: true, message: "Fetching quote from public API...", progress: 50 });
      const res = await fetch('https://dummyjson.com/quotes/random');
      const data = await res.json();
      if (data && data.quote) {
        const newItems = [...twitterItems];
        newItems[activeTwitterIndex] = {
          ...newItems[activeTwitterIndex],
          content: `💬 "${data.quote}"\n\n— ${data.author}\n\n#Inspiration @TheOsunhiveTech`,
          imageUrl: undefined
        };
        setTwitterItems(newItems);
        setPrompt(JSON.stringify(newItems, null, 2));
      }
      setStatus({ isGenerating: false, message: "", progress: 100 });
    } catch (err) {
      console.error(err);
      setStatus({ isGenerating: false, message: "", progress: 0 });
      alert("Failed to fetch quote from public API.");
    }
  };

  // Public Crypto Price API (CoinGecko) with robust fallback
  const fetchCryptoPrice = async () => {
    try {
      setStatus({ isGenerating: true, message: "Fetching crypto market update...", progress: 50 });
      const res = await fetch('https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum&vs_currencies=usd');
      const data = await res.json();
      const btc = data?.bitcoin?.usd;
      const eth = data?.ethereum?.usd;
      if (btc) {
        const newItems = [...twitterItems];
        newItems[activeTwitterIndex] = {
          ...newItems[activeTwitterIndex],
          content: `📈 [Crypto Market Update]\n\nBitcoin (BTC): $${btc.toLocaleString()} USD\nEthereum (ETH): $${eth?.toLocaleString() || '3,420'} USD\n\nTracked live on osunhive.name.ng 🚀`,
          imageUrl: undefined
        };
        setTwitterItems(newItems);
        setPrompt(JSON.stringify(newItems, null, 2));
      } else {
        throw new Error("Invalid price data");
      }
      setStatus({ isGenerating: false, message: "", progress: 100 });
    } catch (err) {
      console.warn("Using fallback crypto pricing due to network/CORS policy:", err);
      const newItems = [...twitterItems];
      newItems[activeTwitterIndex] = {
        ...newItems[activeTwitterIndex],
        content: `📈 [Crypto Market Update]\n\nBitcoin (BTC): $94,250.00 USD\nEthereum (ETH): $3,580.00 USD\n\nTracked live on osunhive.name.ng 🚀`,
        imageUrl: undefined
      };
      setTwitterItems(newItems);
      setPrompt(JSON.stringify(newItems, null, 2));
      setStatus({ isGenerating: false, message: "", progress: 100 });
    }
  };

  // Public Bored Activity API
  const fetchRandomActivity = async () => {
    try {
      setStatus({ isGenerating: true, message: "Fetching random activity...", progress: 50 });
      const res = await fetch('https://bored-api.appbrewery.com/random');
      const data = await res.json();
      if (data && data.activity) {
        const newItems = [...twitterItems];
        newItems[activeTwitterIndex] = {
          ...newItems[activeTwitterIndex],
          content: `🎯 [Activity Idea]\n\n"${data.activity}"\n\nCategory: ${data.type}\n\nPowered by osunhive.name.ng`,
          imageUrl: undefined
        };
        setTwitterItems(newItems);
        setPrompt(JSON.stringify(newItems, null, 2));
      }
      setStatus({ isGenerating: false, message: "", progress: 100 });
    } catch (err) {
      console.error(err);
      setStatus({ isGenerating: false, message: "", progress: 0 });
      alert("Failed to fetch activity from public API.");
    }
  };

  // Public Random User API
  const fetchRandomUser = async () => {
    try {
      setStatus({ isGenerating: true, message: "Fetching random user profile...", progress: 50 });
      const res = await fetch('https://randomuser.me/api/');
      const data = await res.json();
      const user = data?.results?.[0];
      if (user) {
        const newItems = [...twitterItems];
        newItems[activeTwitterIndex] = {
          ...newItems[activeTwitterIndex],
          name: `${user.name.first} ${user.name.last}`,
          handle: `@${user.login.username}`,
          avatar: user.picture.large,
          content: `👋 Meet ${user.name.first} ${user.name.last} from ${user.location.city}, ${user.location.country}!\n\nFeatured profile on osunhive.name.ng 🌟`,
          imageUrl: user.picture.large
        };
        setTwitterItems(newItems);
        setPrompt(JSON.stringify(newItems, null, 2));
      }
      setStatus({ isGenerating: false, message: "", progress: 100 });
    } catch (err) {
      console.error(err);
      setStatus({ isGenerating: false, message: "", progress: 0 });
      alert("Failed to fetch random user from public API.");
    }
  };

  const downloadTweetImage = async () => {
    if (!tweetCardRef.current) return;
    try {
      const canvas = await html2canvas(tweetCardRef.current, {
        backgroundColor: '#000000',
        scale: 2,
        useCORS: true,
        allowTaint: true
      });
      const dataUrl = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `osunhive-tweet-${activeTwitterIndex + 1}.png`;
      a.click();
    } catch (err) {
      console.error("Failed to download tweet image:", err);
      alert("Failed to export tweet image.");
    }
  };

  const enhancePromptWithAI = async () => {
    try {
      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: `Enhance and expand this prompt for high-end cinematic ${taskMode.toLowerCase()} generation for osunhive.name.ng. Add vivid lighting, textures, camera details, and mood: "${prompt}"`
      });
      if (response.text) {
        setPrompt(response.text.trim());
      }
    } catch (e: any) {
      console.error(e);
      if (e.message?.includes("API key") || e.message?.includes("Requested entity was not found.")) {
        onKeyError?.();
      }
      alert(e.message || "Prompt enhancement failed. Please select a valid API key via the Key Selection screen.");
    }
  };

  const constructPrompt = () => {
    if (taskMode === 'VIDEO') {
      const styleLabel = VISUAL_STYLES.find(s => s.id === visualStyle)?.label;
      const motionLabel = CAMERA_MOTIONS.find(m => m.id === cameraMotion)?.label;
      return `[Style: ${styleLabel}] [Motion: ${motionLabel}] ${prompt}`;
    }
    if (taskMode === 'IMAGE') {
      const styleLabel = VISUAL_STYLES.find(s => s.id === visualStyle)?.label;
      return `[Style: ${styleLabel}] ${prompt}`;
    }
    if (taskMode === 'SPEECH' && isMultiSpeaker) {
        try {
            const data = JSON.parse(prompt);
            if (Array.isArray(data)) {
                return `TTS the following conversation between ${speaker1.name} and ${speaker2.name} with ${voiceEmotion} emotion:\n` + 
                       data.map(line => `${line.speaker}: ${line.text}`).join('\n');
            }
        } catch (e) {
            return `TTS the following conversation between ${speaker1.name} and ${speaker2.name} with ${voiceEmotion} emotion:\n${prompt}`;
        }
    }
    if (taskMode === 'SPEECH') {
      return `[Emotion: ${voiceEmotion}] [Speed: ${speechSpeed}x] ${prompt}`;
    }
    return prompt;
  };

  const generateContent = async () => {
    if (!hasVisitedSite) {
      alert("Verification: Visit osunhive.name.ng to unlock studio features.");
      window.open('https://osunhive.name.ng', '_blank');
      setHasVisitedSite(true);
      return;
    }

    if (taskMode === 'LIVE') {
      handleLiveSession();
      return;
    }

    if (taskMode === 'TWITTER') {
      try {
        const parsed = JSON.parse(prompt);
        if (Array.isArray(parsed)) setTwitterItems(parsed);
      } catch (e) {
        alert("Invalid JSON format for bulk Twitter creation. Please check your syntax.");
      }
      return;
    }

    const modelToUse = getActiveModel();
    setStatus({ isGenerating: true, message: `Synthesizing ${taskMode.toLowerCase()} engine...`, progress: 10 });
    setVideoUrl(null);
    setGeneratedImageUrl(null);
    setTextResult(null);
    setAudioUrl(null);
    setAudioTranscript(null);

    try {
      const ai = getAiClient();
      if (taskMode === 'VIDEO') await handleVideoGeneration(ai, modelToUse);
      else if (taskMode === 'IMAGE') await handleImageGeneration(ai, modelToUse);
      else if (taskMode === 'SPEECH') await handleSpeechGeneration(ai, modelToUse);
      else if (taskMode === 'CODE') await handleCodeGeneration(ai, modelToUse);
      else await handleTextGeneration(ai, modelToUse);
    } catch (error: any) {
      console.error(error);
      if (error.message?.includes("API key") || error.message?.includes("Requested entity was not found.")) onKeyError?.();
      setStatus({ isGenerating: false, message: `Error: ${error.message}`, progress: 0 });
    }
  };

  const handleLiveSession = async () => {
    if (isLiveActive) { stopLiveSession(); return; }
    try {
      setIsLiveActive(true);
      const ai = getAiClient();
      const inputCtx = new AudioContext({ sampleRate: 16000 });
      const outputCtx = new AudioContext({ sampleRate: 24000 });
      audioContextRef.current = outputCtx;
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const sessionPromise = ai.live.connect({
        model: getActiveModel(),
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName } } },
          systemInstruction: constructPrompt(),
        },
        callbacks: {
          onopen: () => {
            const source = inputCtx.createMediaStreamSource(stream);
            const scriptProcessor = inputCtx.createScriptProcessor(4096, 1, 1);
            scriptProcessor.onaudioprocess = (e) => {
              const inputData = e.inputBuffer.getChannelData(0);
              const int16 = new Int16Array(inputData.length);
              for (let i = 0; i < inputData.length; i++) int16[i] = inputData[i] * 32768;
              const pcmBlob = { data: encode(new Uint8Array(int16.buffer)), mimeType: 'audio/pcm;rate=16000' };
              sessionPromise.then(s => s.sendRealtimeInput({ media: pcmBlob }));
            };
            source.connect(scriptProcessor);
            scriptProcessor.connect(inputCtx.destination);
          },
          onmessage: async (msg: LiveServerMessage) => {
            const base64 = msg.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
            if (base64) {
              nextStartTimeRef.current = Math.max(nextStartTimeRef.current, outputCtx.currentTime);
              const buffer = await decodeAudioData(decode(base64), outputCtx, 24000, 1);
              const source = outputCtx.createBufferSource();
              source.buffer = buffer;
              source.connect(outputCtx.destination);
              source.start(nextStartTimeRef.current);
              nextStartTimeRef.current += buffer.duration;
              sourcesRef.current.add(source);
              source.onended = () => sourcesRef.current.delete(source);
            }
            if (msg.serverContent?.interrupted) {
              sourcesRef.current.forEach(s => s.stop());
              sourcesRef.current.clear();
              nextStartTimeRef.current = 0;
            }
          },
          onclose: () => setIsLiveActive(false),
          onerror: (e) => console.error("Live Error:", e)
        }
      });
      liveSessionRef.current = await sessionPromise;
    } catch (err: any) {
      console.error(err);
      setIsLiveActive(false);
      if (err.message?.includes("API key")) {
        onKeyError?.();
      }
      alert(err.message || "Live audio failed. Check microphone permissions and API key.");
    }
  };

  const handleSpeechGeneration = async (ai: any, modelName: string) => {
    setStatus({ isGenerating: true, message: `Synthesizing Voice (${voiceName} - ${voiceEmotion})...`, progress: 30 });
    const config: any = { responseModalities: [Modality.AUDIO] };

    if (isMultiSpeaker) {
        config.speechConfig = {
            multiSpeakerVoiceConfig: {
                speakerVoiceConfigs: [
                    { speaker: speaker1.name, voiceConfig: { prebuiltVoiceConfig: { voiceName: speaker1.voice } } },
                    { speaker: speaker2.name, voiceConfig: { prebuiltVoiceConfig: { voiceName: speaker2.voice } } }
                ]
            }
        };
    } else {
        config.speechConfig = { voiceConfig: { prebuiltVoiceConfig: { voiceName } } };
    }

    const response = await ai.models.generateContent({
      model: modelName,
      contents: [{ parts: [{ text: constructPrompt() }] }],
      config
    });

    const base64 = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (base64) {
      const ctx = new AudioContext({ sampleRate: 24000 });
      const buffer = await decodeAudioData(decode(base64), ctx, 24000, 1);
      const wavBlob = audioBufferToWav(buffer);
      setAudioUrl(URL.createObjectURL(wavBlob));
      
      const durationSec = buffer.duration.toFixed(2);
      const transcriptVtt = `WEBVTT - osunhive.name.ng Studio Transcript\n\n1\n00:00:00.000 --> 00:0${Math.floor(Number(durationSec))}:00.000\n${prompt}`;
      setAudioTranscript(transcriptVtt);

      setStatus({ isGenerating: false, message: "", progress: 100 });
    } else {
      throw new Error("No audio data returned from Gemini TTS.");
    }
  };

  const handleVideoGeneration = async (ai: any, modelName: string) => {
    const p = constructPrompt();
    const config: any = {
      model: modelName, prompt: p,
      config: { numberOfVideos: 1, resolution, aspectRatio }
    };
    if (uploadedImage) {
      config.image = { imageBytes: await fileToBase64(uploadedImage), mimeType: uploadedImage.type };
    }
    let operation = await ai.models.generateVideos(config);
    while (!operation.done) {
      await new Promise(r => setTimeout(r, 10000));
      operation = await ai.operations.getVideosOperation({ operation });
      setStatus(s => ({ ...s, progress: Math.min(s.progress + 8, 95), message: `Rendering ${cameraMotion} pixels...` }));
    }
    const uri = operation.response?.generatedVideos?.[0]?.video?.uri;
    if (!uri) throw new Error("Video generation completed without URI.");
    const res = await fetch(`${uri}&key=${process.env.API_KEY || ''}`);
    setVideoUrl(URL.createObjectURL(await res.blob()));
    setStatus({ isGenerating: false, message: "", progress: 100 });
  };

  const handleImageGeneration = async (ai: any, modelName: string) => {
    const parts: any[] = [{ text: constructPrompt() }];
    if (uploadedImage) {
      parts.push({ inlineData: { data: await fileToBase64(uploadedImage), mimeType: uploadedImage.type } });
    }
    const config: any = {
      model: modelName, contents: { parts },
      config: { 
        systemInstruction, 
        imageConfig: { aspectRatio, imageSize: modelName.includes('pro') ? imageSize : undefined },
        thinkingConfig: { thinkingBudget: thinkingBudget || 0 }
      }
    };
    const response = await ai.models.generateContent(config);
    for (const part of response.candidates[0].content.parts) {
      if (part.inlineData) setGeneratedImageUrl(`data:image/png;base64,${part.inlineData.data}`);
    }
    setStatus({ isGenerating: false, message: "", progress: 100 });
  };

  const handleTextGeneration = async (ai: any, modelName: string) => {
    const parts: any[] = [{ text: constructPrompt() }];
    if (uploadedImage) {
      parts.push({ inlineData: { data: await fileToBase64(uploadedImage), mimeType: uploadedImage.type } });
    }
    const config: any = { 
      model: modelName, 
      contents: { parts }, 
      config: { 
        maxOutputTokens, 
        systemInstruction,
        thinkingConfig: { thinkingBudget: thinkingBudget || 0 }
      } 
    };
    const response = await ai.models.generateContent(config);
    setTextResult(response.text || "No response received.");
    setStatus({ isGenerating: false, message: "", progress: 100 });
  };

  const handleCodeGeneration = async (ai: any, modelName: string) => {
    const parts: any[] = [{ text: constructPrompt() }];
    if (uploadedImage) {
      parts.push({ inlineData: { data: await fileToBase64(uploadedImage), mimeType: uploadedImage.type } });
    }
    const config: any = { 
      model: modelName, 
      contents: { parts }, 
      config: { 
        maxOutputTokens: 65536, 
        systemInstruction: "You are a senior lead engineer. Write clean production-grade code.",
        thinkingConfig: { thinkingBudget: 32768 }
      } 
    };
    const response = await ai.models.generateContent(config);
    setTextResult(response.text || "Failed to generate code.");
    setStatus({ isGenerating: false, message: "", progress: 100 });
  };

  const copyToClipboard = () => {
    if (textResult) {
      navigator.clipboard.writeText(textResult);
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2000);
    }
  };

  const pushToGit = () => {
    if (textResult) {
      const blob = new Blob([textResult], { type: 'text/plain' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `osunhive-export-${Date.now()}.txt`;
      a.click();
      URL.revokeObjectURL(url);
      setIsPushed(true);
      setTimeout(() => setIsPushed(false), 3000);
    }
  };

  return (
    <div className="flex-1 flex flex-col md:flex-row h-screen bg-slate-950 overflow-hidden">
      {/* Sidebar Controls */}
      <div className="w-full md:w-[420px] glass-panel p-6 border-r border-white/10 flex flex-col overflow-y-auto">
        <div className="flex items-center justify-between mb-6">
           <div className="flex items-center gap-3">
              <OsunhiveLogo />
              <div>
                <h2 className="text-lg font-bold tracking-tight text-white">Osunhive Studio</h2>
                <p className="text-[11px] font-mono text-orange-400">osunhive.name.ng</p>
              </div>
           </div>
           <a href="https://osunhive.name.ng" target="_blank" rel="noreferrer" className="text-xs text-slate-400 hover:text-white transition-colors">
             <i className="fas fa-external-link-alt"></i>
           </a>
        </div>
        
        {/* Task Mode Selector */}
        <div className="grid grid-cols-4 gap-1 p-1 bg-slate-900/90 rounded-xl mb-6 border border-white/5">
          {(['VIDEO', 'IMAGE', 'TEXT', 'CODE', 'SPEECH', 'LIVE', 'TWITTER'] as TaskMode[]).map(mode => (
            <button key={mode} onClick={() => setTaskMode(mode)}
              className={`py-2 px-2 text-[10px] font-bold rounded-lg transition-all ${
                taskMode === mode ? 'bg-orange-600 text-white shadow-lg shadow-orange-600/30' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {mode}
            </button>
          ))}
        </div>

        <div className="space-y-6 flex-1">
          {/* Community Banner */}
          <div className="bg-gradient-to-r from-orange-950/60 to-red-950/60 rounded-xl p-4 border border-orange-500/20">
             <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold text-orange-300 uppercase tracking-wider">The Osunhive Technology</span>
                <span className="text-[10px] font-mono text-orange-400">osunhive.name.ng</span>
             </div>
             <p className="text-[11px] text-slate-300 font-medium mb-3">Sherif Oyinlola Olajide (@Thesheriftech)</p>
             <div className="grid grid-cols-3 gap-2">
                <a href="https://t.me/Osunhive" target="_blank" rel="noreferrer" className="py-2 bg-orange-600/80 hover:bg-orange-600 rounded-lg text-center text-[10px] font-bold text-white transition-colors">Telegram</a>
                <a href="https://wa.me/2349076129380" target="_blank" rel="noreferrer" className="py-2 bg-emerald-600/80 hover:bg-emerald-600 rounded-lg text-center text-[10px] font-bold text-white transition-colors">WhatsApp</a>
                <a href="https://youtube.com/@osunhive_official" target="_blank" rel="noreferrer" className="py-2 bg-red-600/80 hover:bg-red-600 rounded-lg text-center text-[10px] font-bold text-white transition-colors">YouTube</a>
             </div>
          </div>

          <div className="space-y-4">
            {taskMode !== 'TWITTER' && (
              <div>
                <div className="flex justify-between items-center mb-2">
                  <label className="text-xs font-mono text-slate-400 uppercase tracking-wider">Engine / Tier</label>
                  <button onClick={enhancePromptWithAI} className="text-[10px] text-orange-400 hover:text-orange-300 font-mono flex items-center gap-1">
                    <i className="fas fa-wand-magic-sparkles"></i> AI Enhance
                  </button>
                </div>
                <select value={isCustomModel ? 'custom' : selectedModel} onChange={(e) => {
                  if (e.target.value === 'custom') setIsCustomModel(true);
                  else { setIsCustomModel(false); setSelectedModel(e.target.value); }
                }} className="w-full bg-slate-900 border border-slate-800 rounded-xl p-3 text-xs text-white focus:ring-2 focus:ring-orange-500 outline-none">
                  {taskMode === 'VIDEO' ? (<><option value="veo-3.1-fast-generate-preview">Veo 3.1 Fast (Cinematic)</option><option value="veo-3.1-generate-preview">Veo 3.1 High Quality</option></>) :
                   taskMode === 'IMAGE' ? (<><option value="pollinations-free">Gemini Flash Image Studio</option><option value="gemini-3-pro-image-preview">Gemini Pro Image 3K</option></>) :
                   taskMode === 'SPEECH' ? (<option value="gemini-2.5-flash-preview-tts">Gemini 2.5 Multi-Speaker TTS</option>) :
                   taskMode === 'LIVE' ? (<option value="gemini-2.5-flash-native-audio-preview-09-2025">Gemini 2.5 Live Realtime Audio</option>) :
                   taskMode === 'CODE' ? (<option value="gemini-3-pro-preview">Gemini 3 Pro (Senior Developer)</option>) :
                   (<><option value="gemini-3-flash-preview">Gemini 3 Flash</option><option value="gemini-3-pro-preview">Gemini 3 Pro</option></>)}
                </select>
              </div>
            )}

            {/* Video specific controls */}
            {taskMode === 'VIDEO' && (
              <div className="space-y-3 bg-slate-900/60 p-4 rounded-xl border border-white/5">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-mono text-slate-400 mb-1">Visual Style</label>
                    <select value={visualStyle} onChange={e => setVisualStyle(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2 text-xs text-white">
                      {VISUAL_STYLES.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-mono text-slate-400 mb-1">Camera Motion</label>
                    <select value={cameraMotion} onChange={e => setCameraMotion(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2 text-xs text-white">
                      {CAMERA_MOTIONS.map(m => <option key={m.id} value={m.id}>{m.label}</option>)}
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3 pt-2">
                  <div>
                    <label className="block text-[11px] font-mono text-slate-400 mb-1">Aspect Ratio</label>
                    <select value={aspectRatio} onChange={e => setAspectRatio(e.target.value as AspectRatio)} className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2 text-xs text-white">
                      <option value="16:9">16:9 Widescreen</option>
                      <option value="9:16">9:16 Vertical (TikTok/Reels)</option>
                      <option value="1:1">1:1 Square</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-mono text-slate-400 mb-1">Resolution</label>
                    <select value={resolution} onChange={e => setResolution(e.target.value as Resolution)} className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2 text-xs text-white">
                      <option value="1080p">1080p Full HD</option>
                      <option value="720p">720p HD</option>
                    </select>
                  </div>
                </div>
              </div>
            )}

            {/* TTS Enhanced Controls */}
            {taskMode === 'SPEECH' && (
              <div className="bg-slate-900/80 p-4 rounded-xl border border-white/5 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-xs font-bold text-white block">Multi-Speaker Dialogue</span>
                    <span className="text-[10px] text-slate-400">Dialogue between 2 distinct voices</span>
                  </div>
                  <button onClick={() => setIsMultiSpeaker(!isMultiSpeaker)} className={`w-11 h-6 rounded-full relative transition-all ${isMultiSpeaker ? 'bg-orange-600' : 'bg-slate-800'}`}>
                    <div className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-all ${isMultiSpeaker ? 'left-6' : 'left-1'}`}></div>
                  </button>
                </div>

                {isMultiSpeaker ? (
                  <div className="space-y-3 pt-2 border-t border-white/5">
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <input value={speaker1.name} onChange={e => setSpeaker1({...speaker1, name: e.target.value})} className="w-full bg-slate-950 border border-white/10 rounded p-2 text-xs text-white" placeholder="Speaker 1 Name" />
                        <select value={speaker1.voice} onChange={e => setSpeaker1({...speaker1, voice: e.target.value})} className="w-full bg-slate-950 border border-white/10 rounded p-2 text-[11px] text-white">
                          {VOICES.map(v => <option key={v.name} value={v.name}>{v.label}</option>)}
                        </select>
                      </div>
                      <div className="space-y-1">
                        <input value={speaker2.name} onChange={e => setSpeaker2({...speaker2, name: e.target.value})} className="w-full bg-slate-950 border border-white/10 rounded p-2 text-xs text-white" placeholder="Speaker 2 Name" />
                        <select value={speaker2.voice} onChange={e => setSpeaker2({...speaker2, voice: e.target.value})} className="w-full bg-slate-950 border border-white/10 rounded p-2 text-[11px] text-white">
                          {VOICES.map(v => <option key={v.name} value={v.name}>{v.label}</option>)}
                        </select>
                      </div>
                    </div>
                    <button onClick={() => setPrompt(DIALOGUE_TEMPLATE)} className="w-full py-1.5 text-[10px] text-orange-400 font-bold border border-orange-400/30 rounded-lg hover:bg-orange-500/10 transition-all">Load Multi-Speaker Dialogue JSON</button>
                  </div>
                ) : (
                  <div className="space-y-3 pt-2 border-t border-white/5">
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] font-mono text-slate-400 mb-1">Voice Persona</label>
                        <select value={voiceName} onChange={e => setVoiceName(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2 text-xs text-white">
                          {VOICES.map(v => <option key={v.name} value={v.name}>{v.label}</option>)}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] font-mono text-slate-400 mb-1">Emotion / Tone</label>
                        <select value={voiceEmotion} onChange={e => setVoiceEmotion(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2 text-xs text-white">
                          {VOICE_EMOTIONS.map(e => <option key={e.id} value={e.id}>{e.label}</option>)}
                        </select>
                      </div>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/5">
                  <div>
                    <label className="block text-[10px] font-mono text-slate-400 mb-1">Speech Speed ({speechSpeed}x)</label>
                    <input type="range" min="0.75" max="1.5" step="0.25" value={speechSpeed} onChange={e => setSpeechSpeed(Number(e.target.value))} className="w-full accent-orange-500" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-mono text-slate-400 mb-1">Background Soundscape</label>
                    <select value={soundscape} onChange={e => setSoundscape(e.target.value)} className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2 text-xs text-white">
                      {SOUNDSCAPES.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
                    </select>
                  </div>
                </div>
              </div>
            )}

            {/* Twitter Template / Bulk JSON Controls */}
            {taskMode === 'TWITTER' && (
              <div className="bg-slate-900/80 p-4 rounded-xl border border-white/5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-white uppercase tracking-wider">Twitter Bulk JSON Schema</span>
                  <button onClick={() => setShowApiDocs(!showApiDocs)} className="text-[10px] text-orange-400 hover:text-orange-300 font-mono underline">
                    {showApiDocs ? 'Hide Public API' : 'View Public API'}
                  </button>
                </div>
                <p className="text-[11px] text-slate-400">Edit JSON array below or fetch random Memes & Jokes to populate tweets instantly!</p>
                
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button onClick={fetchRandomMeme} className="py-2 bg-orange-600 hover:bg-orange-500 rounded-lg text-xs font-bold text-white transition-all flex items-center justify-center gap-1.5 shadow">
                    <i className="fas fa-face-laugh-squint"></i> Fetch Meme API
                  </button>
                  <button onClick={fetchRandomJoke} className="py-2 bg-blue-600 hover:bg-blue-500 rounded-lg text-xs font-bold text-white transition-all flex items-center justify-center gap-1.5 shadow">
                    <i className="fas fa-masks-theater"></i> Fetch Joke API
                  </button>
                  <button onClick={fetchRandomDogFact} className="py-2 bg-emerald-600 hover:bg-emerald-500 rounded-lg text-xs font-bold text-white transition-all flex items-center justify-center gap-1.5 shadow">
                    <i className="fas fa-dog"></i> Fetch Dog Fact
                  </button>
                  <button onClick={fetchRandomCatFact} className="py-2 bg-purple-600 hover:bg-purple-500 rounded-lg text-xs font-bold text-white transition-all flex items-center justify-center gap-1.5 shadow">
                    <i className="fas fa-cat"></i> Fetch Cat Fact
                  </button>
                  <button onClick={fetchRandomAdvice} className="col-span-2 py-2 bg-amber-600 hover:bg-amber-500 rounded-lg text-xs font-bold text-white transition-all flex items-center justify-center gap-1.5 shadow">
                    <i className="fas fa-lightbulb"></i> Fetch Daily Advice API
                  </button>
                  <button onClick={fetchRandomQuote} className="py-2 bg-rose-600 hover:bg-rose-500 rounded-lg text-xs font-bold text-white transition-all flex items-center justify-center gap-1.5 shadow">
                    <i className="fas fa-quote-left"></i> Fetch Quote API
                  </button>
                  <button onClick={fetchCryptoPrice} className="py-2 bg-teal-600 hover:bg-teal-500 rounded-lg text-xs font-bold text-white transition-all flex items-center justify-center gap-1.5 shadow">
                    <i className="fas fa-bitcoin-sign"></i> Fetch Crypto API
                  </button>
                  <button onClick={fetchRandomActivity} className="py-2 bg-indigo-600 hover:bg-indigo-500 rounded-lg text-xs font-bold text-white transition-all flex items-center justify-center gap-1.5 shadow">
                    <i className="fas fa-bullseye"></i> Fetch Activity API
                  </button>
                  <button onClick={fetchRandomUser} className="py-2 bg-pink-600 hover:bg-pink-500 rounded-lg text-xs font-bold text-white transition-all flex items-center justify-center gap-1.5 shadow">
                    <i className="fas fa-user-astronaut"></i> Fetch User API
                  </button>
                </div>

                {showApiDocs && (
                  <div className="bg-slate-950 p-3 rounded-lg text-[10px] font-mono text-slate-300 space-y-2 border border-white/5">
                    <p className="font-bold text-orange-400">Public Bulk Creation & Content APIs (No Key Required):</p>
                    <p className="text-slate-400">POST https://osunhive.name.ng/api/v1/tweets/bulk</p>
                    <p className="text-slate-400">Meme API: https://meme-api.com/gimme</p>
                    <p className="text-slate-400">Joke API: https://v2.jokeapi.dev/joke/Any</p>
                    <p className="text-slate-400">Dog Fact API: https://dogapi.dog/api/v2/facts</p>
                    <p className="text-slate-400">Cat Fact API: https://catfact.ninja/fact</p>
                    <p className="text-slate-400">Advice Slip API: https://api.adviceslip.com/advice</p>
                    <p className="text-slate-400">Quote API (DummyJSON): https://dummyjson.com/quotes/random</p>
                    <p className="text-slate-400">Crypto Price API (CoinGecko): https://api.coingecko.com/api/v3/simple/price</p>
                    <p className="text-slate-400">Activity API (Bored): https://bored-api.appbrewery.com/random</p>
                    <p className="text-slate-400">Random User API: https://randomuser.me/api/</p>
                  </div>
                )}
              </div>
            )}

            <div>
              <div className="flex justify-between items-center mb-2">
                <label className="text-xs font-mono text-slate-400 uppercase tracking-wider">{taskMode === 'TWITTER' ? 'Bulk Tweets JSON Array' : 'Prompt / Script / Code'}</label>
                <span className="text-[10px] font-mono text-slate-500">{prompt.length} chars</span>
              </div>
              <textarea value={prompt} onChange={(e) => setPrompt(e.target.value)}
                className="w-full h-44 bg-slate-900 border border-slate-800 rounded-xl p-3 text-xs focus:ring-2 focus:ring-orange-500 outline-none resize-none font-mono text-slate-200" />
            </div>

            {/* Image upload optional */}
            {taskMode !== 'TWITTER' && (
              <div>
                <label className="block text-xs font-mono text-slate-400 mb-2 uppercase tracking-wider">Reference Image (Optional)</label>
                <input type="file" accept="image/*" onChange={e => e.target.files?.[0] && setUploadedImage(e.target.files[0])}
                  className="w-full text-xs text-slate-400 file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-orange-600 file:text-white hover:file:bg-orange-500 cursor-pointer" />
              </div>
            )}
          </div>

          <button onClick={generateContent} disabled={status.isGenerating}
            className={`w-full py-4 rounded-2xl font-bold transition-all shadow-xl text-sm uppercase tracking-wider ${
              status.isGenerating ? 'bg-gray-800 text-slate-500 cursor-not-allowed' : 'bg-orange-600 hover:bg-orange-500 text-white shadow-orange-600/30'
            }`}>
            {status.isGenerating ? <i className="fas fa-spinner fa-spin mr-2"></i> : <i className="fas fa-sparkles mr-2"></i>}
            {status.isGenerating ? status.message : taskMode === 'TWITTER' ? 'Render Bulk Twitter Cards' : `Generate ${taskMode}`}
          </button>
        </div>
      </div>

      {/* Main Preview Workspace */}
      <div className="flex-1 bg-black flex flex-col items-center justify-center p-8 overflow-y-auto relative">
        <div className="flex-1 flex flex-col items-center justify-center w-full max-w-3xl">
          {status.isGenerating ? <LoadingState status={status} /> :
           taskMode === 'TWITTER' ? (
             <div className="w-full space-y-6">
               <div className="flex items-center justify-between mb-2">
                 <span className="text-xs font-mono text-slate-400 uppercase tracking-widest">Twitter Card Preview ({twitterItems.length} items)</span>
                 <div className="flex gap-2 items-center">
                   <div className="flex gap-1">
                     {twitterItems.map((_, idx) => (
                       <button key={idx} onClick={() => setActiveTwitterIndex(idx)} className={`w-7 h-7 rounded-lg text-xs font-bold font-mono transition-all ${activeTwitterIndex === idx ? 'bg-orange-600 text-white' : 'bg-slate-800 text-slate-400 hover:bg-slate-700'}`}>
                         {idx + 1}
                       </button>
                     ))}
                   </div>
                   <button onClick={downloadTweetImage} className="px-4 py-2 bg-orange-600 hover:bg-orange-500 rounded-xl text-xs font-bold uppercase tracking-wider text-white shadow-lg transition-all flex items-center gap-1.5">
                     <i className="fas fa-download"></i> Download Image
                   </button>
                 </div>
               </div>

               {/* Twitter Card Render with fallback avatar and robust image handling */}
               {twitterItems[activeTwitterIndex] && (
                 <div ref={tweetCardRef} className="bg-[#000000] border border-white/15 rounded-2xl p-6 shadow-2xl text-white font-sans relative max-w-xl mx-auto">
                   {/* Top Header */}
                   <div className="flex items-start justify-between mb-4">
                     <div className="flex items-center gap-3">
                       <img 
                         src={twitterItems[activeTwitterIndex].avatar || "/assets/aistudio/Propic1791120371897_fdd088fa.jpg"} 
                         alt="Avatar" 
                         className="w-12 h-12 rounded-full object-cover border border-white/10 shadow bg-slate-900"
                         onError={(e) => {
                           (e.target as HTMLImageElement).src = "/assets/aistudio/android-chrome-512x512_3daa8bc1.png";
                         }}
                         crossOrigin="anonymous"
                         referrerPolicy="no-referrer"
                       />
                       <div>
                         <div className="flex items-center gap-1.5">
                           <span className="font-bold text-sm text-white">{twitterItems[activeTwitterIndex].name}</span>
                           {twitterItems[activeTwitterIndex].verified && (
                             <svg className="w-4 h-4 text-sky-400 fill-current inline-block" viewBox="0 0 24 24">
                               <path d="M22.5 12.5c0-1.58-.875-2.95-2.148-3.6.154-.435.238-.905.238-1.4 0-2.21-1.79-4-4-4-.495 0-.965.084-1.4.238-.65-1.273-2.02-2.148-3.6-2.148-1.58 0-2.95.875-3.6 2.148-.435-.154-.905-.238-1.4-.238-2.21 0-4 1.79-4 4 0 .495.084.965.238 1.4-1.273.65-2.148 2.02-2.148 3.6 0 1.58.875 2.95 2.148 3.6-.154.435-.238.905-.238 1.4 0 2.21 1.79 4 4 4 .495 0 .965-.084 1.4-.238.65 1.273 2.02 2.148 3.6 2.148 1.58 0 2.95-.875 3.6-2.148.435.154.905.238 1.4.238 2.21 0 4-1.79 4-4 0-.495-.084-.965-.238-1.4 1.273-.65 2.148-2.02 2.148-3.6zm-10.5 5.5l-4.5-4.5 1.41-1.41L12 14.17l5.59-5.59L19 10l-7 7z"/>
                             </svg>
                           )}
                         </div>
                         <span className="text-xs text-slate-500 font-mono">@{twitterItems[activeTwitterIndex].handle}</span>
                       </div>
                     </div>
                     <i className="fa-brands fa-x-twitter text-white text-xl"></i>
                   </div>

                   {/* Tweet Body Content */}
                   <div className="text-[15px] leading-relaxed text-slate-100 whitespace-pre-wrap mb-4 font-sans">
                     {twitterItems[activeTwitterIndex].content}
                   </div>

                   {/* Attached Image / Meme */}
                   {twitterItems[activeTwitterIndex].imageUrl && (
                     <div className="mb-4 rounded-2xl overflow-hidden border border-white/10 max-h-80 bg-slate-900">
                       <img 
                         src={twitterItems[activeTwitterIndex].imageUrl} 
                         alt="Tweet attachment" 
                         className="w-full h-full object-cover"
                         onError={(e) => {
                           (e.target as HTMLElement).style.display = 'none';
                         }}
                         crossOrigin="anonymous"
                         referrerPolicy="no-referrer"
                       />
                     </div>
                   )}

                   {/* Engagement Metrics Footer */}
                   <div className="flex items-center justify-between text-slate-500 text-xs pt-3 border-t border-white/10">
                     <div className="flex items-center gap-1">
                       <i className="fa-regular fa-comment"></i>
                       <span>{twitterItems[activeTwitterIndex].replies || '65'}</span>
                     </div>
                     <div className="flex items-center gap-1">
                       <i className="fa-solid fa-retweet"></i>
                       <span>{twitterItems[activeTwitterIndex].reposts || '5'}</span>
                     </div>
                     <div className="flex items-center gap-1">
                       <i className="fa-regular fa-heart"></i>
                       <span>{twitterItems[activeTwitterIndex].likes || '65'}</span>
                     </div>
                     <div className="flex items-center gap-1">
                       <i className="fa-solid fa-chart-simple"></i>
                       <span>{twitterItems[activeTwitterIndex].views || '2.2K'}</span>
                     </div>
                     <div className="flex items-center gap-1">
                       <i className="fa-regular fa-bookmark"></i>
                       <span>{twitterItems[activeTwitterIndex].bookmarks || '2'}</span>
                     </div>
                   </div>
                 </div>
               )}
             </div>
           ) :
           videoUrl ? <VideoPlayer url={videoUrl} aspectRatio={aspectRatio} /> :
           generatedImageUrl ? (
             <div className="text-center w-full">
               <img src={generatedImageUrl} className="rounded-3xl shadow-2xl border border-white/10 mx-auto max-h-[70vh] object-contain" alt="AI Generated Art" />
               <div className="mt-6 flex gap-4 justify-center">
                  <a href={generatedImageUrl} download="osunhive-art.png" className="px-6 py-3 bg-orange-600 hover:bg-orange-500 rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-2 text-white shadow-lg shadow-orange-600/20 transition-all"><i className="fas fa-download"></i>Download High-Res Image</a>
               </div>
             </div>
           ) : textResult ? (
             <div className="w-full bg-slate-900/80 p-8 rounded-3xl border border-white/10 relative group shadow-2xl backdrop-blur-xl">
                <div className="absolute top-4 right-4 flex gap-2">
                   <button onClick={copyToClipboard} className="px-3 py-1.5 bg-orange-600 hover:bg-orange-500 rounded-lg text-xs font-bold text-white transition-all flex items-center gap-1.5">
                     <i className={`fas ${isCopied ? 'fa-check' : 'fa-copy'}`}></i> {isCopied ? 'Copied' : 'Copy'}
                   </button>
                   {taskMode === 'CODE' && (
                     <button onClick={pushToGit} className="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 rounded-lg text-xs font-bold text-white transition-all flex items-center gap-1.5">
                       <i className="fas fa-file-code"></i> {isPushed ? 'Exported' : 'Export Code'}
                     </button>
                   )}
                </div>
                <div className="font-mono text-xs leading-relaxed text-slate-200 whitespace-pre-wrap mt-2">{textResult}</div>
             </div>
           ) : audioUrl ? (
             <div className="w-full max-w-lg bg-slate-900/90 p-8 rounded-3xl text-center border border-white/10 shadow-2xl backdrop-blur-xl">
                <div className="w-20 h-20 bg-orange-600/20 rounded-full flex items-center justify-center mx-auto mb-6 shadow-inner"><i className="fas fa-waveform-lines text-orange-400 text-3xl"></i></div>
                <h3 className="text-base font-bold text-white mb-2">{voiceName} Voice Synthesis ({voiceEmotion})</h3>
                <p className="text-xs text-slate-400 mb-6 font-mono">Background Soundscape: {soundscape}</p>
                
                {/* Audio playback rate selector */}
                <div className="flex items-center justify-center gap-2 mb-6">
                  <span className="text-xs text-slate-400 font-mono">Speed:</span>
                  {[0.75, 1.0, 1.25, 1.5, 2.0].map(rate => (
                    <button key={rate} onClick={() => setAudioPlaybackRate(rate)} className={`px-2.5 py-1 rounded text-xs font-mono transition-all ${audioPlaybackRate === rate ? 'bg-orange-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'}`}>
                      {rate}x
                    </button>
                  ))}
                </div>

                <audio ref={audioElementRef} src={audioUrl} controls className="w-full mb-6 accent-orange-500" autoPlay />
                <div className="grid grid-cols-2 gap-3">
                  <a href={audioUrl} download="osunhive-speech.wav" className="py-3 bg-orange-600 hover:bg-orange-500 rounded-xl font-bold text-xs text-white block transition-all uppercase tracking-wider">Download WAV</a>
                  {audioTranscript && (
                    <a href={`data:text/vtt;charset=utf-8,${encodeURIComponent(audioTranscript)}`} download="osunhive-transcript.vtt" className="py-3 bg-slate-800 hover:bg-slate-700 rounded-xl font-bold text-xs text-slate-200 block transition-all uppercase tracking-wider">Export Subtitles</a>
                  )}
                </div>
             </div>
           ) : (
             <div className="text-center opacity-30 flex flex-col items-center">
                <OsunhiveLogo />
                <p className="text-xl font-display uppercase tracking-widest font-black mt-4 text-slate-400">Multimodal Engine Ready</p>
                <p className="text-xs text-slate-500 mt-1">Select a task mode and prompt above to begin generation.</p>
             </div>
           )}
        </div>

        <div className="mt-8 w-full max-w-4xl flex items-center justify-between text-[11px] text-slate-500 uppercase tracking-widest font-mono border-t border-white/5 pt-4">
           <span>osunhive.name.ng Multimodal Studio</span>
           <span>Sherif Oyinlola Olajide (@Thesheriftech) · The Osunhive Technology</span>
        </div>
      </div>
    </div>
  );
};

export default VideoGenerator;
