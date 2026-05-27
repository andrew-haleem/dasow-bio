import React, { useState, useEffect, useRef } from 'react';

// Icons implemented as clean inline SVGs for responsive, reliable, and high-performance display

export default function App() {
  const [theme, setTheme] = useState('dark');
  const [activeTab, setActiveTab] = useState('links'); // links, quiz, bot, simulator
  const [isBookingOpen, setIsBookingOpen] = useState(false);
  const [bookingDate, setBookingDate] = useState('');
  const [bookingTime, setBookingTime] = useState('');
  const [bookingName, setBookingName] = useState('');
  const [bookingEmail, setBookingEmail] = useState('');
  const [bookingService, setBookingService] = useState('AI & Business Automation');
  const [bookingConfirmed, setBookingConfirmed] = useState(false);

  // Chatbot State
  const [botMessage, setBotMessage] = useState('Hi! I\'m the DASOW AI representative. Ask me how we can automate your operations or scale your brand, or choose a prompt below!');
  const [userQuery, setUserQuery] = useState('');
  const [isBotLoading, setIsBotLoading] = useState(false);
  const [voiceName, setVoiceName] = useState('Kore'); // Default prebuilt voice
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Quiz State
  const [quizStep, setQuizStep] = useState(1);
  const [quizAnswers, setQuizAnswers] = useState({ goal: '', industry: '', team: '' });
  const [quizResult, setQuizResult] = useState<any>(null);

  // Simulator State
  const [simPhoneNumber, setSimPhoneNumber] = useState('');
  const [simStatus, setSimStatus] = useState('idle'); // idle, calling, missed, sms_sent
  const [smsReplies, setSmsReplies] = useState<any[]>([]);
  const [userSmsInput, setUserSmsInput] = useState('');

  // Toast / Status Message
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  // Pre-baked responses for offline / no-API fallback to keep experience bulletproof
  const getFallbackAnswer = (query) => {
    const q = query.toLowerCase();
    if (q.includes('price') || q.includes('cost')) {
      return {
        text: "We build custom digital roadmaps tailored to your P&L. Our solutions scale from simple automation setups to comprehensive CMO-level growth marketing. Let's hop on a discovery call to build your quote!",
        speech: "We build custom digital roadmaps tailored to your balance sheet. Let's jump on a discovery call to build your specific roadmap."
      };
    }
    if (q.includes('automate') || q.includes('ai') || q.includes('missed')) {
      return {
        text: "DASOW's AI and Automations eliminate repetitive manual work. We set up smart Voice AI, Yelp Auto-replies, and our famous 'Missed Call' Text-Back systems to capture hot leads instantly.",
        speech: "DASOW's automation systems eliminate repetitive tasks. We deploy custom voice conversational agents and immediate missed call text response logic."
      };
    }
    if (q.includes('marketing') || q.includes('ads') || q.includes('grow')) {
      return {
        text: "We stop scrolls with world-class creatives and convert clicks with ultra-optimized landing pages. We handle Paid Ads, SEO, and Brand Identity under one transparent roof.",
        speech: "We drive profitable digital marketing by combining scroll-stopping visual design with technical high-performance landing pages."
      };
    }
    if (q.includes('tech') || q.includes('support') || q.includes('it') || q.includes('cyber')) {
      return {
        text: "Beyond basic IT support, we provide full business infrastructure support: secure Cloud Collaboration setups, reliable backup & disaster recovery, and 24/7 cybersecurity monitoring.",
        speech: "We provide complete managed IT security, secure cloud engineering, and dynamic disaster recovery to scale your operations safely."
      };
    }
    return {
      text: "DASOW.IO is a premium digital transformation agency based in Orange County and LA. We combine custom AI, tech operations, and marketing to grow your revenue. How can we help you today?",
      speech: "DASOW is a complete digital transformation partner for business technology, AI automations, and growth marketing. Let us help you scale."
    };
  };

  // Convert Gemini TTS PCM to playable WAV
  const convertPcmToWav = (base64Pcm, sampleRate) => {
    try {
      const binaryString = atob(base64Pcm);
      const bytes = new Uint8Array(binaryString.length);
      for (let i = 0; i < binaryString.length; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }

      const wavBuffer = new ArrayBuffer(44 + bytes.length);
      const view = new DataView(wavBuffer);

      // "RIFF" chunk
      view.setUint32(0, 0x52494646, false);
      view.setUint32(4, 36 + bytes.length, true);
      // "WAVE" format
      view.setUint32(8, 0x57415645, false);
      // "fmt " subchunk
      view.setUint32(12, 0x666d7420, false);
      view.setUint32(16, 16, true); // size of subchunk
      view.setUint16(20, 1, true);  // PCM format
      view.setUint16(22, 1, true);  // Mono
      view.setUint32(24, sampleRate, true);
      view.setUint32(28, sampleRate * 2, true); // byte rate (sampleRate * channels * bytesPerSample)
      view.setUint16(32, 2, true);  // block align
      view.setUint16(34, 16, true); // 16-bit
      // "data" subchunk
      view.setUint32(36, 0x64617461, false);
      view.setUint32(40, bytes.length, true);

      // Write PCM data
      for (let i = 0; i < bytes.length; i++) {
        view.setUint8(44 + i, bytes[i]);
      }

      const blob = new Blob([wavBuffer], { type: 'audio/wav' });
      return URL.createObjectURL(blob);
    } catch (e) {
      console.error("PCM conversion error", e);
      return null;
    }
  };

  // Primary Gemini AI API Call logic
  const handleBotSubmit = async (queryText?: string) => {
    const query = queryText || userQuery;
    if (!query.trim()) return;

    setIsBotLoading(true);
    setBotMessage("Analyzing and preparing voice response...");
    if (audioUrl) {
      URL.revokeObjectURL(audioUrl);
      setAudioUrl(null);
    }
    setIsPlaying(false);

    // Fallback info setup
    const fallback = getFallbackAnswer(query);
    const apiKey = ""; // Canvas runtime injection handler

    if (!apiKey) {
      // Local fallback using browser Speech Synthesis & direct pre-cooked texts for speed
      setTimeout(() => {
        setBotMessage(fallback.text);
        setIsBotLoading(false);
        playSpeechBrowserFallback(fallback.text);
      }, 800);
      return;
    }

    try {
      // Step 1: Query Gemini 2.5 Flash Preview for custom smart marketing text
      let retryCount = 0;
      let delay = 1000;
      let textResponse = "";
      const systemPrompt = "You are the smart, helpful, and highly sophisticated AI business assistant for DASOW.IO, an elite digital transformation agency in LA/Orange County. They handle: 1. AI & Business Automations (Voice AI, Yelp automations, Missed-call text back). 2. Premium Tech Solutions (Managed IT, secure Cloud, Cybersecurity). 3. Scalable Growth Marketing (Paid ads, high-perf landing pages, SEO, brand positioning). Provide a super concise answer (under 200 characters) directly answering the customer and reminding them of our core value of bringing tech and revenue goals under one roof.";

      while (retryCount < 3) {
        try {
          const textRes = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-09-2025:generateContent?key=${apiKey}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ parts: [{ text: query }] }],
              systemInstruction: { parts: [{ text: systemPrompt }] }
            })
          });

          if (textRes.ok) {
            const data = await textRes.json();
            textResponse = data.candidates?.[0]?.content?.parts?.[0]?.text || fallback.text;
            break;
          }
        } catch (e) {
          retryCount++;
          await new Promise(r => setTimeout(r, delay));
          delay *= 2;
        }
      }

      if (!textResponse) textResponse = fallback.text;
      setBotMessage(textResponse);

      // Step 2: Speak response with Gemini TTS
      retryCount = 0;
      delay = 1000;
      let audioBase64 = null;
      let sampleRate = 24000;

      while (retryCount < 3) {
        try {
          const ttsRes = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent?key=${apiKey}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ parts: [{ text: `Say clearly and professional: ${textResponse}` }] }],
              generationConfig: {
                responseModalities: ["AUDIO"],
                speechConfig: {
                  voiceConfig: {
                    prebuiltVoiceConfig: {
                      voiceName: voiceName
                    }
                  }
                }
              },
              model: "gemini-2.5-flash-preview-tts"
            })
          });

          if (ttsRes.ok) {
            const ttsData = await ttsRes.json();
            const part = ttsData.candidates?.[0]?.content?.parts?.[0];
            audioBase64 = part?.inlineData?.data;
            const mimeType = part?.inlineData?.mimeType || 'audio/L16;rate=24000';
            const rateMatch = mimeType.match(/rate=(\d+)/);
            if (rateMatch) sampleRate = parseInt(rateMatch[1]);
            break;
          }
        } catch (e) {
          retryCount++;
          await new Promise(r => setTimeout(r, delay));
          delay *= 2;
        }
      }

      if (audioBase64) {
        const url = convertPcmToWav(audioBase64, sampleRate);
        if (url) {
          setAudioUrl(url);
          setIsBotLoading(false);
          // Play automatically
          setTimeout(() => {
            if (audioRef.current) {
              audioRef.current.play()
                .then(() => setIsPlaying(true))
                .catch(err => console.log("Auto-play blocked, user interaction needed", err));
            }
          }, 300);
        } else {
          throw new Error("PCM Conversion failed");
        }
      } else {
        // Fallback to browser TTS if API fails or returns no audio
        playSpeechBrowserFallback(textResponse);
        setIsBotLoading(false);
      }

    } catch (error) {
      console.error(error);
      setBotMessage(fallback.text);
      playSpeechBrowserFallback(fallback.text);
      setIsBotLoading(false);
    }
  };

  // Fallback for standard browser speech synthesis
  const playSpeechBrowserFallback = (text) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 1.05;
      utterance.pitch = 1.0;
      
      // Select appropriate sounding voice
      const voices = window.speechSynthesis.getVoices();
      const idealVoice = voices.find(v => v.name.includes('Google') || v.name.includes('Natural')) || voices[0];
      if (idealVoice) utterance.voice = idealVoice;

      utterance.onstart = () => setIsPlaying(true);
      utterance.onend = () => setIsPlaying(false);
      utterance.onerror = () => setIsPlaying(false);
      window.speechSynthesis.speak(utterance);
    }
  };

  const stopAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsPlaying(false);
  };

  // Interactive Quiz assessment logic
  const handleQuizAnswer = (field, value) => {
    const updated = { ...quizAnswers, [field]: value };
    setQuizAnswers(updated);
    if (quizStep < 3) {
      setQuizStep(quizStep + 1);
    } else {
      calculateQuizResult(updated);
    }
  };

  const calculateQuizResult = (answers) => {
    let title = "";
    let description = "";
    let solutions = [];
    let benefit = "";

    if (answers.goal === 'automate') {
      title = "AI Automation & Scaling Package";
      description = "Your business is ready to replace boring, manual tasks with high-efficiency automation systems.";
      solutions = ["Missed Call Text-Back Setup", "Yelp & Google Business Auto-Responder", "Conversational AI Voice Dispatcher"];
      benefit = "Saves up to 15+ operational hours per week and ensures 100% of missed prospects get an instant reply.";
    } else if (answers.goal === 'leads') {
      title = "High-Performance Growth Blueprint";
      description = "We stop the scroll and turn cold clicks into highly qualified calls and sales.";
      solutions = ["Precision Paid Social & Search Ads", "Ultra-Fast Converting Landing Pages", "Custom Retargeting Matrix"];
      benefit = "Maximizes your ad spend and lowers customer acquisition costs by matching beautiful branding with conversion data.";
    } else if (answers.goal === 'it') {
      title = "Enterprise Operations & Security Setup";
      description = "Ideal for teams needing absolute tech reliability, cloud power, and iron-clad cybersecurity.";
      solutions = ["Unified Cloud Collaboration Suite", "24/7 Managed Security & Threat Protection", "Automated Backup & Rapid Disaster Recovery"];
      benefit = "Protects business assets and maintains uptime, so your staff can focus on high-value business strategy.";
    } else {
      title = "DASOW 360 Transformation Suite";
      description = "A complete, tailored digital transformation. We align your tech, marketing, and systems directly with your P&L.";
      solutions = ["Custom Tech Operations Audit", "Scalable Growth Funnel + CRM Integration", "AI Voice Agent Development"];
      benefit = "Unifies all tools, brand messaging, and automation paths into one integrated high-growth machine.";
    }

    setQuizResult({ title, description, solutions, benefit });
  };

  const resetQuiz = () => {
    setQuizStep(1);
    setQuizAnswers({ goal: '', industry: '', team: '' });
    setQuizResult(null);
  };

  // "Missed Call" Text-Back Simulator logic
  const startSimulatorCall = () => {
    if (!simPhoneNumber) {
      showToast("Please enter a mock phone number to simulate!");
      return;
    }
    setSimStatus('calling');
    setSmsReplies([]);

    // 1. Call for 3 seconds, then "hang up" to represent a missed call
    setTimeout(() => {
      setSimStatus('missed');
      showToast("Call Missed! Triggering automatic text back...");

      // 2. Automated SMS response arrives 2.5 seconds later
      setTimeout(() => {
        setSimStatus('sms_sent');
        setSmsReplies([
          {
            sender: 'dasow',
            time: 'Just Now',
            text: `📲 [DASOW Automation] Hi! We just missed your call at ${simPhoneNumber}. We're currently helping other businesses scale, but we want to talk to you! How can we help you grow today?`
          }
        ]);
      }, 2500);

    }, 3500);
  };

  const sendSmsResponse = (e) => {
    e.preventDefault();
    if (!userSmsInput.trim()) return;

    const newReply = {
      sender: 'user',
      time: 'Just Now',
      text: userSmsInput
    };

    setSmsReplies(prev => [...prev, newReply]);
    const userMsg = userSmsInput;
    setUserSmsInput('');

    // Trigger dynamic automated reply
    setTimeout(() => {
      let automatedAnswer = "Thanks! Our LA team has received this. Would you like to lock in a 15-minute Discovery Call to discuss this further?";
      const lower = userMsg.toLowerCase();
      if (lower.includes('yes') || lower.includes('sure') || lower.includes('book') || lower.includes('call')) {
        automatedAnswer = "Awesome! Tap the 'Book Discovery Call' button inside this web app to pick a slot that fits your schedule. Talk soon!";
      } else if (lower.includes('pricing') || lower.includes('cost')) {
        automatedAnswer = "Pricing depends on your custom workflow, but basic automations start around $499. Let's schedule a call to tailor a plan to your budget!";
      }

      setSmsReplies(prev => [...prev, {
        sender: 'dasow',
        time: 'Just Now',
        text: `📲 ${automatedAnswer}`
      }]);
    }, 1500);
  };

  // Submit appointment booking
  const handleBookingSubmit = (e) => {
    e.preventDefault();
    if (!bookingName || !bookingEmail || !bookingDate || !bookingTime) {
      showToast("Please fill in all details!");
      return;
    }
    setBookingConfirmed(true);
    showToast("Booking Successful!");
  };

  // QR Code generator using simple Canvas
  useEffect(() => {
    const canvas = document.getElementById('share-qr') as HTMLCanvasElement;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, 150, 150);
      
      // Outer border (Updated to Blue/Cyan accent)
      ctx.strokeStyle = theme === 'dark' ? '#3B82F6' : '#0284C7';
      ctx.lineWidth = 4;
      ctx.strokeRect(5, 5, 140, 140);

      // Simple abstract high-tech QR matrix representation
      ctx.fillStyle = theme === 'dark' ? '#FFFFFF' : '#111827';
      
      // Standard QR anchors
      ctx.fillRect(15, 15, 35, 35);
      ctx.clearRect(22, 22, 21, 21);
      ctx.fillRect(26, 26, 13, 13);

      ctx.fillRect(100, 15, 35, 35);
      ctx.clearRect(107, 22, 21, 21);
      ctx.fillRect(111, 26, 13, 13);

      ctx.fillRect(15, 100, 35, 35);
      ctx.clearRect(22, 107, 21, 21);
      ctx.fillRect(26, 111, 13, 13);

      // Random mini-squares to simulate details
      ctx.fillRect(60, 20, 10, 10);
      ctx.fillRect(75, 35, 15, 10);
      ctx.fillRect(60, 60, 30, 30);
      ctx.fillRect(105, 65, 10, 25);
      ctx.fillRect(120, 100, 15, 15);
      ctx.fillRect(70, 110, 20, 10);
      ctx.fillRect(60, 125, 15, 10);

      // Center cyan/blue dot representation of modern QR designs
      ctx.fillStyle = '#06B6D4';
      ctx.fillRect(70, 70, 10, 10);
    }
  }, [theme, activeTab]);

  return (
    <div className={`min-h-screen transition-colors duration-300 flex flex-col items-center py-6 px-4 ${
      theme === 'dark' ? 'bg-neutral-950 text-white' : 'bg-neutral-50 text-neutral-900'
    }`}>
      
      {/* Background ambient glowing orbs (Mobile friendly, GPU accelerated) - UPDATED TO BLUES */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-lg h-[400px] overflow-hidden pointer-events-none -z-10">
        <div className="absolute -top-40 left-10 w-72 h-72 rounded-full bg-blue-600/20 blur-[100px]" />
        <div className="absolute top-20 -right-20 w-80 h-80 rounded-full bg-cyan-500/15 blur-[120px]" />
      </div>

      {/* Main Container */}
      <div className="w-full max-w-md flex flex-col gap-6">
        
        {/* Top Header Controls */}
        <div className="flex justify-between items-center px-2">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
            <span className={`text-xs font-semibold uppercase tracking-wider ${theme === 'dark' ? 'text-neutral-400' : 'text-neutral-600'}`}>
              LA & OC Digital Partner
            </span>
          </div>
          
          {/* Theme toggler */}
          <button 
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            className={`p-2.5 rounded-full border transition-all duration-300 ${
              theme === 'dark' 
                ? 'bg-neutral-900/80 border-neutral-800 hover:border-blue-500/50 text-blue-400' 
                : 'bg-white border-neutral-200 hover:border-blue-500 text-blue-600 shadow-md'
            }`}
            aria-label="Toggle Theme"
          >
            {theme === 'dark' ? (
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364-6.364l-.707.707M6.343 17.657l-.707.707m12.728 0l-.707-.707M6.343 4.343l-.707-.707M16.24 16.24a6 6 0 11-8.485-8.485 6 6 0 018.485 8.485z" />
              </svg>
            ) : (
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
              </svg>
            )}
          </button>
        </div>

        {/* Agency Profile Header Card - UPDATED DECORATIVE ACCENT & LOGO GLO TO PREMIUM BLUES */}
        <div className={`p-6 rounded-3xl border text-center relative overflow-hidden transition-all duration-300 ${
          theme === 'dark' 
            ? 'bg-neutral-900/60 border-neutral-800/80 backdrop-blur-md shadow-2xl' 
            : 'bg-white border-neutral-200/80 shadow-xl'
        }`}>
          {/* Decorative Glowing Accent Bar */}
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-blue-600 via-indigo-500 to-cyan-400" />
          
          {/* Animated Logo Container */}
          <div className="inline-flex justify-center items-center mb-4 relative">
            <div className="absolute -inset-1 rounded-2xl bg-gradient-to-r from-blue-600 to-cyan-400 blur-sm opacity-70 animate-pulse" />
            <div className={`relative px-4 py-2.5 rounded-2xl font-black text-2xl tracking-wider ${
              theme === 'dark' ? 'bg-neutral-950 text-white' : 'bg-neutral-900 text-white'
            }`}>
              DASOW<span className="text-cyan-400">.IO</span>
            </div>
          </div>

          <div className="flex justify-center items-center gap-1.5 mb-2">
            <h1 className="text-xl font-bold tracking-tight">Digital Transformation Agency</h1>
            <span className="text-blue-500" title="Verified business">
              <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
                <path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10 10-4.5 10-10S17.5 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/>
              </svg>
            </span>
          </div>

          <p className={`text-sm mb-4 leading-relaxed ${theme === 'dark' ? 'text-neutral-400' : 'text-neutral-600'}`}>
            We build, position, and grow brands with precision. Bringing your Tech, AI Automations, and Paid Marketing under one single roof.
          </p>

          <div className="flex flex-wrap justify-center gap-2 mb-2">
            <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${
              theme === 'dark' ? 'bg-neutral-800 text-neutral-300' : 'bg-neutral-100 text-neutral-700'
            }`}>
              📍 Orange County
            </span>
            <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${
              theme === 'dark' ? 'bg-neutral-800 text-neutral-300' : 'bg-neutral-100 text-neutral-700'
            }`}>
              📍 Los Angeles
            </span>
          </div>
        </div>

        {/* Dynamic Interactive Features Selection Tabs */}
        <div className={`grid grid-cols-4 p-1.5 rounded-2xl border transition-all duration-300 ${
          theme === 'dark' ? 'bg-neutral-900/50 border-neutral-800' : 'bg-neutral-200/50 border-neutral-300'
        }`}>
          <button 
            onClick={() => setActiveTab('links')}
            className={`py-2 text-xs font-bold rounded-xl transition-all duration-300 ${
              activeTab === 'links'
                ? 'bg-blue-600 text-white shadow'
                : theme === 'dark' ? 'text-neutral-400 hover:text-white' : 'text-neutral-600 hover:text-neutral-900'
            }`}
          >
            Links
          </button>
          <button 
            onClick={() => setActiveTab('bot')}
            className={`py-2 text-xs font-bold rounded-xl transition-all duration-300 relative ${
              activeTab === 'bot'
                ? 'bg-blue-600 text-white shadow'
                : theme === 'dark' ? 'text-neutral-400 hover:text-white' : 'text-neutral-600 hover:text-neutral-900'
            }`}
          >
            Voice AI
            <span className="absolute -top-1 -right-1 bg-red-500 text-[9px] text-white px-1 rounded-full animate-bounce">
              New
            </span>
          </button>
          <button 
            onClick={() => setActiveTab('simulator')}
            className={`py-2 text-xs font-bold rounded-xl transition-all duration-300 ${
              activeTab === 'simulator'
                ? 'bg-blue-600 text-white shadow'
                : theme === 'dark' ? 'text-neutral-400 hover:text-white' : 'text-neutral-600 hover:text-neutral-900'
            }`}
          >
            SMS Test
          </button>
          <button 
            onClick={() => setActiveTab('quiz')}
            className={`py-2 text-xs font-bold rounded-xl transition-all duration-300 ${
              activeTab === 'quiz'
                ? 'bg-blue-600 text-white shadow'
                : theme === 'dark' ? 'text-neutral-400 hover:text-white' : 'text-neutral-600 hover:text-neutral-900'
            }`}
          >
            Matcher
          </button>
        </div>

        {/* ==================== TAB CONTENT: PRIMARY LINKS ==================== */}
        {activeTab === 'links' && (
          <div className="flex flex-col gap-3">
            
            {/* Primary Live Appointment Booking Action Card */}
            <button
              onClick={() => setIsBookingOpen(true)}
              className="w-full relative group overflow-hidden rounded-2xl bg-gradient-to-r from-blue-600 to-cyan-500 p-0.5 shadow-lg hover:shadow-blue-500/20 transition-all duration-300 transform active:scale-[0.98]"
            >
              <span className="absolute inset-0 bg-white/10 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
              <div className={`p-4 rounded-[14px] flex items-center justify-between text-left ${
                theme === 'dark' ? 'bg-neutral-900/90 text-white' : 'bg-white text-neutral-900'
              }`}>
                <div className="flex items-center gap-3.5">
                  <div className="p-2.5 rounded-xl bg-blue-500/10 text-blue-500">
                    <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                  </div>
                  <div>
                    <h3 className="font-bold text-sm">Free Business Discovery Call</h3>
                    <p className={`text-xs mt-0.5 ${theme === 'dark' ? 'text-neutral-400' : 'text-neutral-500'}`}>
                      Select a date to build your custom tech roadmap
                    </p>
                  </div>
                </div>
                <div className="text-blue-500 group-hover:translate-x-1 transition-transform duration-300">
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </div>
              </div>
            </button>

            {/* Quick Action Category Header */}
            <h2 className={`text-xs font-bold uppercase tracking-wider mt-2 px-1 ${
              theme === 'dark' ? 'text-neutral-500' : 'text-neutral-400'
            }`}>
              Explore our capabilities
            </h2>

            {/* Services Links */}
            {[
              {
                title: "AI & Business Automations",
                desc: "Missed Call text-backs, Voice dispatch, smart CRM integrations",
                badge: "Popular",
                icon: (
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                  </svg>
                ),
                color: "text-cyan-500"
              },
              {
                title: "Growth Marketing & Paid Ads",
                desc: "High-performance search, social ad funnels & branding",
                badge: "ROI Focused",
                icon: (
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 3.055A9.003 9.003 0 1020.945 13H11V3.055z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.488 9H15V3.512A9.025 9.025 0 0120.488 9z" />
                  </svg>
                ),
                color: "text-blue-500"
              },
              {
                title: "Complete Tech & Cybersecurity",
                desc: "Managed IT support, Cloud strategy & disaster recovery",
                badge: "Ironclad",
                icon: (
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                  </svg>
                ),
                color: "text-indigo-500"
              }
            ].map((service, index) => (
              <div
                key={index}
                onClick={() => {
                  setBookingService(service.title);
                  setIsBookingOpen(true);
                }}
                className={`p-4 rounded-2xl border cursor-pointer transition-all duration-300 hover:scale-[1.01] flex items-center justify-between ${
                  theme === 'dark' 
                    ? 'bg-neutral-900/40 border-neutral-800/80 hover:bg-neutral-900/80 hover:border-blue-500/30' 
                    : 'bg-white border-neutral-200 hover:bg-neutral-50 hover:border-blue-500/50 shadow-sm'
                }`}
              >
                <div className="flex gap-3">
                  <div className={`p-2 rounded-xl ${theme === 'dark' ? 'bg-neutral-800 text-white' : 'bg-neutral-100 text-neutral-800'} ${service.color}`}>
                    {service.icon}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-sm">{service.title}</h3>
                      <span className="text-[10px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-500 tracking-wide">
                        {service.badge}
                      </span>
                    </div>
                    <p className={`text-xs mt-0.5 ${theme === 'dark' ? 'text-neutral-400' : 'text-neutral-500'}`}>
                      {service.desc}
                    </p>
                  </div>
                </div>
                <div className={`${theme === 'dark' ? 'text-neutral-600' : 'text-neutral-400'}`}>
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </div>
              </div>
            ))}

            {/* General Direct Web Links */}
            <h2 className={`text-xs font-bold uppercase tracking-wider mt-2 px-1 ${
              theme === 'dark' ? 'text-neutral-500' : 'text-neutral-400'
            }`}>
              General Links
            </h2>

            <a
              href="https://www.dasow.io/"
              target="_blank"
              rel="noopener noreferrer"
              className={`p-4 rounded-2xl border transition-all duration-300 flex items-center justify-between group ${
                theme === 'dark' 
                  ? 'bg-neutral-900/40 border-neutral-800/80 hover:border-neutral-700 hover:bg-neutral-900' 
                  : 'bg-white border-neutral-200 hover:border-neutral-300 hover:bg-neutral-50 shadow-sm'
              }`}
            >
              <div className="flex items-center gap-3">
                <span className="text-xl">🌐</span>
                <div>
                  <h3 className="font-bold text-sm">Visit our Full Website</h3>
                  <p className={`text-xs ${theme === 'dark' ? 'text-neutral-400' : 'text-neutral-500'}`}>
                    www.dasow.io
                  </p>
                </div>
              </div>
              <div className="text-blue-500 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                </svg>
              </div>
            </a>

            {/* Quick Consultation Quote Form widget embedded directly */}
            <div className={`p-5 rounded-2xl border mt-2 ${
              theme === 'dark' ? 'bg-neutral-900/30 border-neutral-800' : 'bg-white border-neutral-200 shadow-sm'
            }`}>
              <h3 className="font-bold text-sm mb-1">Get an Automated Call Back</h3>
              <p className={`text-xs mb-3 ${theme === 'dark' ? 'text-neutral-400' : 'text-neutral-500'}`}>
                Type your phone below. We'll trigger our AI system to showcase rapid lead response!
              </p>
              <div className="flex gap-2">
                <input
                  type="tel"
                  placeholder="(310) 555-0199"
                  value={simPhoneNumber}
                  onChange={(e) => setSimPhoneNumber(e.target.value)}
                  className={`flex-1 px-3 py-2 rounded-xl text-xs border focus:outline-none focus:ring-1 focus:ring-blue-500 transition-colors ${
                    theme === 'dark' 
                      ? 'bg-neutral-950 border-neutral-800 text-white' 
                      : 'bg-neutral-50 border-neutral-300 text-neutral-900'
                  }`}
                />
                <button
                  onClick={() => {
                    setActiveTab('simulator');
                    startSimulatorCall();
                  }}
                  className="bg-blue-600 hover:bg-blue-500 active:scale-95 text-white font-bold text-xs px-4 py-2 rounded-xl transition-all"
                >
                  Test Automation
                </button>
              </div>
            </div>

          </div>
        )}

        {/* ==================== TAB CONTENT: DYNAMIC VOICE AI ASSISTANT ==================== */}
        {activeTab === 'bot' && (
          <div className={`p-5 rounded-2xl border flex flex-col gap-4 relative overflow-hidden transition-all duration-300 ${
            theme === 'dark' ? 'bg-neutral-900/40 border-neutral-800' : 'bg-white border-neutral-200 shadow-lg'
          }`}>
            
            {/* Visual Header */}
            <div className="flex items-center justify-between border-b pb-3 border-neutral-800/10 dark:border-neutral-800">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-blue-600 to-cyan-400 flex items-center justify-center text-white shadow font-bold text-xs">
                  AI
                </div>
                <div>
                  <h3 className="font-bold text-sm">DASOW Smart Representative</h3>
                  <p className="text-[10px] text-green-500 font-medium">● Online • Synthesis Active</p>
                </div>
              </div>

              {/* Selector for TTS Voice */}
              <div className="flex items-center gap-1">
                <label className="text-[9px] font-bold text-neutral-400">Voice:</label>
                <select 
                  value={voiceName}
                  onChange={(e) => setVoiceName(e.target.value)}
                  className={`text-[10px] p-1 rounded font-semibold border focus:outline-none focus:ring-1 focus:ring-blue-500 ${
                    theme === 'dark' 
                      ? 'bg-neutral-950 border-neutral-800 text-white' 
                      : 'bg-neutral-100 border-neutral-300 text-neutral-800'
                  }`}
                >
                  <option value="Kore">Kore (Male-Deep)</option>
                  <option value="Zephyr">Zephyr (Warm)</option>
                  <option value="Leda">Leda (Female-Crisp)</option>
                  <option value="Puck">Puck (Energetic)</option>
                </select>
              </div>
            </div>

            {/* Conversation display container */}
            <div className={`p-4 rounded-xl text-xs leading-relaxed min-h-[90px] flex flex-col justify-center transition-colors relative ${
              theme === 'dark' ? 'bg-neutral-950 text-neutral-300' : 'bg-neutral-50 text-neutral-800'
            }`}>
              {isBotLoading ? (
                <div className="flex flex-col items-center justify-center gap-2">
                  <div className="flex space-x-1.5">
                    <span className="w-2.5 h-2.5 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                    <span className="w-2.5 h-2.5 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                    <span className="w-2.5 h-2.5 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                  </div>
                  <span className="text-[10px] text-neutral-400">Consulting DASOW strategy index...</span>
                </div>
              ) : (
                <p>{botMessage}</p>
              )}
            </div>

            {/* Hidden Audio element for custom wave playback */}
            {audioUrl && (
              <audio 
                ref={audioRef} 
                src={audioUrl} 
                onEnded={() => setIsPlaying(false)}
                className="hidden"
              />
            )}

            {/* Playback Controls & Animated wave visualization */}
            <div className="flex justify-between items-center bg-blue-500/5 p-3 rounded-xl border border-blue-500/10">
              <div className="flex items-center gap-2.5">
                {isPlaying ? (
                  <button 
                    onClick={stopAudio}
                    className="w-10 h-10 rounded-full bg-red-600 hover:bg-red-500 flex items-center justify-center text-white transition-all active:scale-95 shadow"
                  >
                    <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                      <rect x="6" y="6" width="12" height="12" rx="1" />
                    </svg>
                  </button>
                ) : (
                  <button 
                    onClick={() => {
                      if (audioRef.current) {
                        audioRef.current.play();
                        setIsPlaying(true);
                      } else {
                        // Re-trigger with current fallback speech
                        playSpeechBrowserFallback(botMessage);
                      }
                    }}
                    className="w-10 h-10 rounded-full bg-blue-600 hover:bg-blue-500 flex items-center justify-center text-white transition-all active:scale-95 shadow"
                    disabled={isBotLoading}
                  >
                    <svg className="w-4 h-4 fill-current ml-0.5" viewBox="0 0 24 24">
                      <path d="M8 5v14l11-7z" />
                    </svg>
                  </button>
                )}
                <div>
                  <span className="text-xs font-bold block">
                    {isPlaying ? "Speaking..." : "Play Voice Synthesis"}
                  </span>
                  <span className="text-[10px] text-neutral-400 block">
                    {isPlaying ? "Voice agent actively talking" : "Click to hear representative"}
                  </span>
                </div>
              </div>

              {/* Animated Wave visualizer when speaking */}
              <div className="flex items-end gap-1 h-6">
                {[1, 2, 3, 4, 5, 6].map((i) => (
                  <span 
                    key={i} 
                    className={`w-1 rounded-full bg-blue-500 transition-all ${
                      isPlaying 
                        ? 'animate-pulse' 
                        : 'h-1.5'
                    }`}
                    style={{
                      height: isPlaying ? `${Math.floor(Math.random() * 20) + 6}px` : '6px',
                      animationDuration: `${0.4 + (i * 0.1)}s`,
                      animationDelay: `${i * 0.05}s`
                    }}
                  />
                ))}
              </div>
            </div>

            {/* Prompt presets */}
            <div className="flex flex-col gap-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 px-1">
                Preset Inquiries
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {[
                  "What is DASOW's process?",
                  "How do AI voice agents work?",
                  "Tell me about IT Security solutions",
                  "How to scale using Google Ads?"
                ].map((preset, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleBotSubmit(preset)}
                    className={`p-2.5 rounded-xl border text-[10px] text-left font-semibold transition-all ${
                      theme === 'dark'
                        ? 'bg-neutral-950 border-neutral-800 hover:border-blue-500/50 hover:bg-neutral-900/50 text-neutral-300'
                        : 'bg-neutral-50 border-neutral-200 hover:border-blue-500/50 hover:bg-neutral-100 text-neutral-700'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            {/* Custom Input Field */}
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Ask DASOW AI anything..."
                value={userQuery}
                onChange={(e) => setUserQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleBotSubmit();
                }}
                className={`flex-1 px-3 py-2 text-xs rounded-xl border focus:outline-none focus:ring-1 focus:ring-blue-500 ${
                  theme === 'dark' 
                    ? 'bg-neutral-950 border-neutral-800 text-white' 
                    : 'bg-neutral-100 border-neutral-300 text-neutral-800'
                }`}
              />
              <button
                onClick={() => handleBotSubmit()}
                className="bg-blue-600 hover:bg-blue-500 active:scale-95 text-white text-xs px-4 py-2 rounded-xl transition-all font-bold"
              >
                Ask
              </button>
            </div>

          </div>
        )}

        {/* ==================== TAB CONTENT: MISSED CALL SMS SIMULATOR ==================== */}
        {activeTab === 'simulator' && (
          <div className="flex flex-col gap-4">
            
            {/* Context block explaining the automation value */}
            <div className={`p-4 rounded-2xl border text-xs leading-relaxed ${
              theme === 'dark' ? 'bg-neutral-900/30 border-neutral-800 text-neutral-300' : 'bg-white border-neutral-200 text-neutral-700 shadow-sm'
            }`}>
              <span className="font-bold text-blue-500">How it works:</span> When a prospect calls and you are busy, DASOW's automated text engine triggers an instant SMS within seconds, capturing the client instantly before they call a competitor. Test it live below!
            </div>

            {/* Phone Simulator Frame */}
            <div className={`border-8 rounded-[40px] p-4 flex flex-col gap-3 relative max-w-[340px] mx-auto w-full aspect-[9/16] shadow-2xl transition-all duration-300 ${
              theme === 'dark' ? 'bg-neutral-950 border-neutral-800' : 'bg-neutral-100 border-neutral-300'
            }`}>
              
              {/* Phone Camera Notch */}
              <div className="absolute top-1.5 left-1/2 -translate-x-1/2 w-28 h-5 bg-black rounded-full z-20 flex items-center justify-around px-4">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-900" />
                <span className="w-10 h-1 rounded-full bg-neutral-800" />
              </div>

              {/* Status Bar */}
              <div className="flex justify-between items-center text-[10px] font-bold px-2.5 mt-2 text-neutral-500 z-10">
                <span>4:32 PM</span>
                <div className="flex items-center gap-1">
                  <span>5G</span>
                  <span className="w-4 h-2.5 border rounded-sm flex items-center px-[1px]">
                    <span className="h-full w-3/4 bg-neutral-500 rounded-[1px]" />
                  </span>
                </div>
              </div>

              {/* Phone Content Canvas Area */}
              <div className={`flex-1 rounded-3xl p-3 flex flex-col justify-between overflow-hidden relative ${
                theme === 'dark' ? 'bg-neutral-900' : 'bg-white'
              }`}>
                
                {/* 1. CALL DIALING STATE */}
                {simStatus === 'calling' && (
                  <div className="flex-1 flex flex-col items-center justify-center text-center gap-6 animate-pulse">
                    <div>
                      <div className="w-16 h-16 rounded-full bg-blue-600/10 flex items-center justify-center text-blue-500 mx-auto text-xl mb-3">
                        📞
                      </div>
                      <h4 className="font-bold text-sm">Calling DASOW Agency</h4>
                      <p className="text-[10px] text-neutral-400 mt-1">{simPhoneNumber || "Connecting..."}</p>
                    </div>
                    <span className="text-xs bg-blue-500/10 text-blue-400 font-extrabold px-3 py-1 rounded-full">
                      Lines busy... simulating missed call
                    </span>
                  </div>
                )}

                {/* 2. INITIAL PHONE INPUT GUIDE */}
                {simStatus === 'idle' && (
                  <div className="flex-1 flex flex-col items-center justify-center text-center gap-4 px-2">
                    <span className="text-3xl">📱</span>
                    <div>
                      <h4 className="font-bold text-sm">Missed Call Simulator</h4>
                      <p className="text-[10px] text-neutral-400 mt-1.5 leading-relaxed">
                        Enter your actual or a mock phone number below to simulate dialing our busy office line.
                      </p>
                    </div>
                    
                    <div className="w-full flex flex-col gap-2">
                      <input
                        type="tel"
                        placeholder="Your mock number"
                        value={simPhoneNumber}
                        onChange={(e) => setSimPhoneNumber(e.target.value)}
                        className={`w-full px-3 py-2 text-xs rounded-xl border focus:outline-none focus:ring-1 focus:ring-blue-500 text-center ${
                          theme === 'dark' ? 'bg-neutral-950 border-neutral-800 text-white' : 'bg-neutral-50 border-neutral-200'
                        }`}
                      />
                      <button
                        onClick={startSimulatorCall}
                        className="bg-blue-600 hover:bg-blue-500 text-white font-extrabold text-xs py-2 rounded-xl active:scale-95 transition-all"
                      >
                        Dial DASOW Office
                      </button>
                    </div>
                  </div>
                )}

                {/* 3. CALL MISSED STATE (TRANSITION) */}
                {simStatus === 'missed' && (
                  <div className="flex-1 flex flex-col items-center justify-center text-center gap-4 text-red-500">
                    <span className="text-3xl">🔇</span>
                    <div>
                      <h4 className="font-extrabold text-sm">Call Missed!</h4>
                      <p className="text-[10px] text-neutral-400 mt-1">Line returned busy signal</p>
                    </div>
                    <span className="text-[9px] text-neutral-400 animate-pulse">
                      Processing automation response...
                    </span>
                  </div>
                )}

                {/* 4. SMS CONVERSATION ACTIVE STATE */}
                {simStatus === 'sms_sent' && (
                  <div className="flex-1 flex flex-col justify-between h-full">
                    {/* SMS Top Header */}
                    <div className="flex items-center gap-2 border-b border-neutral-800 pb-2 mb-2 text-left">
                      <div className="w-6 h-6 rounded-full bg-neutral-800 text-[10px] flex items-center justify-center font-bold">
                        D
                      </div>
                      <div>
                        <h5 className="text-[10px] font-bold">DASOW Interactive SMS</h5>
                        <p className="text-[8px] text-neutral-500">Business Automation Active</p>
                      </div>
                    </div>

                    {/* Messages Container */}
                    <div className="flex-1 overflow-y-auto flex flex-col gap-2 p-1 max-h-[160px]">
                      {smsReplies.map((reply, i) => (
                        <div 
                          key={i}
                          className={`max-w-[85%] rounded-2xl p-2.5 text-[10px] leading-relaxed ${
                            reply.sender === 'dasow'
                              ? 'bg-neutral-800 text-neutral-200 self-start rounded-tl-sm'
                              : 'bg-blue-600 text-white self-end rounded-tr-sm'
                          }`}
                        >
                          {reply.text}
                          <span className="block text-[7px] text-neutral-400 text-right mt-1">
                            {reply.time}
                          </span>
                        </div>
                      ))}
                    </div>

                    {/* Chat Text Bar Form */}
                    <form onSubmit={sendSmsResponse} className="flex gap-1.5 mt-2 pt-2 border-t border-neutral-800">
                      <input
                        type="text"
                        placeholder="Reply to DASOW..."
                        value={userSmsInput}
                        onChange={(e) => setUserSmsInput(e.target.value)}
                        className={`flex-1 px-2 py-1 text-[10px] rounded-lg border focus:outline-none focus:ring-1 focus:ring-blue-500 ${
                          theme === 'dark' ? 'bg-neutral-950 border-neutral-800 text-white' : 'bg-neutral-100 border-neutral-200'
                        }`}
                      />
                      <button
                        type="submit"
                        className="bg-blue-600 hover:bg-blue-500 text-white text-[10px] px-2.5 py-1 rounded-lg font-bold"
                      >
                        Send
                      </button>
                    </form>
                  </div>
                )}

              </div>

              {/* Home Indicator line */}
              <div className="w-24 h-1 bg-neutral-600 rounded-full mx-auto mt-1" />
            </div>

            {/* Back to simulator setting */}
            {simStatus !== 'idle' && (
              <button 
                onClick={() => setSimStatus('idle')}
                className="mx-auto text-xs text-blue-500 hover:underline flex items-center gap-1.5"
              >
                ◀ Reset and call another number
              </button>
            )}

          </div>
        )}

        {/* ==================== TAB CONTENT: AI SERVICE MATCHER QUIZ ==================== */}
        {activeTab === 'quiz' && (
          <div className={`p-5 rounded-2xl border transition-all duration-300 ${
            theme === 'dark' ? 'bg-neutral-900/40 border-neutral-800' : 'bg-white border-neutral-200 shadow-lg'
          }`}>
            
            {/* Step 1 */}
            {quizStep === 1 && (
              <div className="flex flex-col gap-4 text-center">
                <div>
                  <span className="text-blue-500 text-xs font-bold uppercase tracking-wider">Step 1 of 3</span>
                  <h3 className="font-bold text-base mt-1">What is your primary bottleneck or goal?</h3>
                </div>
                <div className="flex flex-col gap-2">
                  {[
                    { id: 'automate', title: 'Manual Tasks taking too much time', desc: 'Need custom automations & AI logic' },
                    { id: 'leads', title: 'We need more sales & leads', desc: 'Need growth marketing & ad scale' },
                    { id: 'it', title: 'Need stable secure IT', desc: 'Need full cloud backup & support' },
                    { id: 'all', title: 'Complete digital transformation', desc: 'Need all of the above integrated' }
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      onClick={() => handleQuizAnswer('goal', opt.id)}
                      className={`p-3 rounded-xl border text-left text-xs transition-all duration-200 hover:scale-[1.01] ${
                        theme === 'dark'
                          ? 'bg-neutral-950 border-neutral-800 hover:border-blue-500/50'
                          : 'bg-neutral-50 border-neutral-200 hover:border-blue-500'
                      }`}
                    >
                      <span className="font-bold block">{opt.title}</span>
                      <span className={`text-[10px] ${theme === 'dark' ? 'text-neutral-500' : 'text-neutral-500'}`}>{opt.desc}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Step 2 */}
            {quizStep === 2 && (
              <div className="flex flex-col gap-4 text-center">
                <div>
                  <span className="text-blue-500 text-xs font-bold uppercase tracking-wider">Step 2 of 3</span>
                  <h3 className="font-bold text-base mt-1">What best describes your business niche?</h3>
                </div>
                <div className="flex flex-col gap-2">
                  {[
                    { id: 'local', title: 'Local Service Company', desc: 'Law firms, clinics, agencies, real estate' },
                    { id: 'ecommerce', title: 'E-commerce & Brands', desc: 'Direct-to-consumer online stores' },
                    { id: 'saas', title: 'Technology & SaaS', desc: 'B2B software, applications' },
                    { id: 'other', title: 'Other specialized niche', desc: 'Healthcare, construction, manufacturing' }
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      onClick={() => handleQuizAnswer('industry', opt.id)}
                      className={`p-3 rounded-xl border text-left text-xs transition-all duration-200 hover:scale-[1.01] ${
                        theme === 'dark'
                          ? 'bg-neutral-950 border-neutral-800 hover:border-blue-500/50'
                          : 'bg-neutral-50 border-neutral-200 hover:border-blue-500'
                      }`}
                    >
                      <span className="font-bold block">{opt.title}</span>
                      <span className={`text-[10px] ${theme === 'dark' ? 'text-neutral-500' : 'text-neutral-500'}`}>{opt.desc}</span>
                    </button>
                  ))}
                </div>
                <button onClick={() => setQuizStep(1)} className="text-xs text-neutral-400 hover:underline mt-2">
                  ◀ Back
                </button>
              </div>
            )}

            {/* Step 3 */}
            {quizStep === 3 && !quizResult && (
              <div className="flex flex-col gap-4 text-center">
                <div>
                  <span className="text-blue-500 text-xs font-bold uppercase tracking-wider">Step 3 of 3</span>
                  <h3 className="font-bold text-base mt-1">Do you have a marketing or tech team?</h3>
                </div>
                <div className="flex flex-col gap-2">
                  {[
                    { id: 'none', title: 'No dedicated specialists', desc: 'Founders/Management do it themselves' },
                    { id: 'small', title: 'Small internal team', desc: 'Need support, scale & expert roadmap' },
                    { id: 'yes', title: 'Yes, looking for partner', desc: 'Want agency quality to bypass local hiring' }
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      onClick={() => handleQuizAnswer('team', opt.id)}
                      className={`p-3 rounded-xl border text-left text-xs transition-all duration-200 hover:scale-[1.01] ${
                        theme === 'dark'
                          ? 'bg-neutral-950 border-neutral-800 hover:border-blue-500/50'
                          : 'bg-neutral-50 border-neutral-200 hover:border-blue-500'
                      }`}
                    >
                      <span className="font-bold block">{opt.title}</span>
                      <span className={`text-[10px] ${theme === 'dark' ? 'text-neutral-500' : 'text-neutral-500'}`}>{opt.desc}</span>
                    </button>
                  ))}
                </div>
                <button onClick={() => setQuizStep(2)} className="text-xs text-neutral-400 hover:underline mt-2">
                  ◀ Back
                </button>
              </div>
            )}

            {/* Results Page */}
            {quizResult && (
              <div className="flex flex-col gap-4">
                <div className="text-center">
                  <span className="text-green-500 text-xs font-bold uppercase tracking-wider">★ Best Fit Found ★</span>
                  <h3 className="font-black text-lg mt-1 text-blue-500">{quizResult.title}</h3>
                </div>

                <div className={`p-4 rounded-xl text-xs leading-relaxed ${
                  theme === 'dark' ? 'bg-neutral-950' : 'bg-neutral-100 text-neutral-800'
                }`}>
                  <p className="font-medium mb-3">{quizResult.description}</p>
                  
                  <div className="mb-3">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-blue-500 block mb-1">
                      Target Solutions:
                    </span>
                    <ul className="list-disc pl-4 space-y-1">
                      {quizResult.solutions.map((sol, index) => (
                        <li key={index} className="font-semibold">{sol}</li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-blue-500 block mb-1">
                      Projected Outcome:
                    </span>
                    <p className="font-semibold italic">{quizResult.benefit}</p>
                  </div>
                </div>

                <div className="flex gap-2">
                  <button
                    onClick={resetQuiz}
                    className={`flex-1 text-xs font-bold py-2.5 rounded-xl border transition-all ${
                      theme === 'dark' 
                        ? 'bg-neutral-950 border-neutral-800 text-neutral-300' 
                        : 'bg-neutral-100 border-neutral-300 text-neutral-700'
                    }`}
                  >
                    Retake Quiz
                  </button>
                  <button
                    onClick={() => {
                      setBookingService(quizResult.title);
                      setIsBookingOpen(true);
                    }}
                    className="flex-1 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold py-2.5 rounded-xl active:scale-95 transition-all shadow-md"
                  >
                    Secure Consultation
                  </button>
                </div>
              </div>
            )}

          </div>
        )}

        {/* Dynamic Interactive Share / QR Code Card */}
        <div className={`p-5 rounded-2xl border flex flex-col items-center text-center gap-3 transition-all duration-300 ${
          theme === 'dark' ? 'bg-neutral-900/30 border-neutral-800/80' : 'bg-white border-neutral-200/80 shadow-md'
        }`}>
          <div>
            <h3 className="font-bold text-sm">Share this Bio Page</h3>
            <p className={`text-xs mt-0.5 ${theme === 'dark' ? 'text-neutral-400' : 'text-neutral-500'}`}>
              Display this QR at your checkout, store or presentation slides
            </p>
          </div>
          
          {/* Dynamic canvas element generating QR pattern */}
          <div className="p-2 bg-white rounded-xl shadow-inner inline-block">
            <canvas id="share-qr" width="150" height="150" className="w-[130px] h-[130px]" />
          </div>

          <button
            onClick={() => {
              // Standard fallback for local browser clipboard copy
              const tempInput = document.createElement('input');
              tempInput.value = 'https://dasow.io';
              document.body.appendChild(tempInput);
              tempInput.select();
              document.execCommand('copy');
              document.body.removeChild(tempInput);
              showToast("Link copied to clipboard!");
            }}
            className={`text-xs font-bold px-4 py-2 rounded-xl transition-all border flex items-center gap-2 ${
              theme === 'dark'
                ? 'bg-neutral-900 hover:bg-neutral-850 border-neutral-800 text-neutral-200'
                : 'bg-neutral-100 hover:bg-neutral-200 border-neutral-300 text-neutral-800'
            }`}
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m0 0h2a2 2 0 012 2v3m2 4H10m0 0l3-3m-3 3l3 3" />
            </svg>
            Copy URL to Clipboard
          </button>
        </div>

        {/* Dynamic Accordion FAQs */}
        <div className="flex flex-col gap-2">
          <h2 className={`text-xs font-bold uppercase tracking-wider px-1 ${
            theme === 'dark' ? 'text-neutral-500' : 'text-neutral-400'
          }`}>
            Frequently Asked Questions
          </h2>
          {[
            {
              q: "Where is DASOW located?",
              a: "We are proudly based in Southern California, serving clients throughout Orange County, Los Angeles, and virtually across the nation."
            },
            {
              q: "What is your typical turnaround time?",
              a: "Standard automation funnels, CRM setups, and web integrations are built, tested, and fully deployed within 2 to 4 weeks."
            }
          ].map((item, idx) => {
            const [open, setOpen] = useState(false);
            return (
              <div 
                key={idx}
                className={`rounded-xl border overflow-hidden transition-all ${
                  theme === 'dark' ? 'bg-neutral-900/20 border-neutral-800' : 'bg-white border-neutral-200 shadow-sm'
                }`}
              >
                <button
                  onClick={() => setOpen(!open)}
                  className="w-full p-4 text-left font-bold text-xs flex justify-between items-center"
                >
                  <span>{item.q}</span>
                  <span className="text-blue-500 font-extrabold">{open ? '−' : '＋'}</span>
                </button>
                {open && (
                  <p className={`px-4 pb-4 text-xs leading-relaxed border-t border-neutral-800/10 dark:border-neutral-800/50 pt-3 ${
                    theme === 'dark' ? 'text-neutral-400' : 'text-neutral-600'
                  }`}>
                    {item.a}
                  </p>
                )}
              </div>
            );
          })}
        </div>

        {/* Trust Footer Grid */}
        <div className={`p-4 rounded-2xl border grid grid-cols-3 gap-2 text-center transition-all ${
          theme === 'dark' ? 'bg-neutral-900/10 border-neutral-800/60' : 'bg-neutral-100 border-neutral-200'
        }`}>
          <div>
            <span className="block font-black text-blue-500 text-lg">15+</span>
            <span className={`text-[9px] font-bold uppercase ${theme === 'dark' ? 'text-neutral-500' : 'text-neutral-500'}`}>Weekly Hours Saved</span>
          </div>
          <div className="border-x border-neutral-800/10 dark:border-neutral-800">
            <span className="block font-black text-blue-500 text-lg">360°</span>
            <span className={`text-[9px] font-bold uppercase ${theme === 'dark' ? 'text-neutral-500' : 'text-neutral-500'}`}>Revenue Engine</span>
          </div>
          <div>
            <span className="block font-black text-blue-500 text-lg">100%</span>
            <span className={`text-[9px] font-bold uppercase ${theme === 'dark' ? 'text-neutral-500' : 'text-neutral-500'}`}>Transparency</span>
          </div>
        </div>

        {/* Social Badges and Copyright */}
        <div className="flex flex-col items-center gap-4 mt-2 pb-10">
          <div className="flex gap-4">
            {/* LinkedIn Mock */}
            <a href="#" className={`w-9 h-9 rounded-full flex items-center justify-center border transition-colors ${
              theme === 'dark' ? 'border-neutral-800 hover:border-blue-500/50 text-neutral-400 hover:text-blue-500' : 'border-neutral-200 text-neutral-600 hover:text-blue-500 shadow-sm bg-white'
            }`}>
              <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                <path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z"/>
              </svg>
            </a>
            {/* X/Twitter Mock */}
            <a href="#" className={`w-9 h-9 rounded-full flex items-center justify-center border transition-colors ${
              theme === 'dark' ? 'border-neutral-800 hover:border-blue-500/50 text-neutral-400 hover:text-blue-500' : 'border-neutral-200 text-neutral-600 hover:text-blue-500 shadow-sm bg-white'
            }`}>
              <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                <path d="M24 4.557c-.883.392-1.832.656-2.828.775 1.017-.609 1.798-1.574 2.165-2.724-.951.564-2.005.974-3.127 1.195-.897-.957-2.178-1.555-3.594-1.555-3.179 0-5.515 2.966-4.797 6.045-4.091-.205-7.719-2.165-10.148-5.144-1.29 2.213-.669 5.108 1.523 6.574-.806-.026-1.566-.247-2.229-.616-.054 2.281 1.581 4.415 3.949 4.89-.693.188-1.452.232-2.224.084.626 1.956 2.444 3.379 4.6 3.419-2.07 1.623-4.678 2.348-7.29 2.04 2.179 1.397 4.768 2.212 7.548 2.212 9.142 0 14.307-7.721 13.995-14.646.962-.695 1.797-1.562 2.457-2.549z"/>
              </svg>
            </a>
            {/* Instagram Mock */}
            <a href="#" className={`w-9 h-9 rounded-full flex items-center justify-center border transition-colors ${
              theme === 'dark' ? 'border-neutral-800 hover:border-blue-500/50 text-neutral-400 hover:text-blue-500' : 'border-neutral-200 text-neutral-600 hover:text-blue-500 shadow-sm bg-white'
            }`}>
              <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/>
              </svg>
            </a>
          </div>

          <p className="text-[10px] text-neutral-500 font-medium text-center">
            © 2026 DASOW.IO. All Rights Reserved.<br />
            Where Innovation Meets Execution.
          </p>
        </div>

      </div>

      {/* ==================== INTERACTIVE APPOINTMENT SCHEDULER MODAL ==================== */}
      {isBookingOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className={`w-full max-w-sm rounded-3xl p-6 border relative transition-all duration-300 ${
            theme === 'dark' ? 'bg-neutral-900 border-neutral-800 text-white' : 'bg-white border-neutral-200 text-neutral-900'
          }`}>
            
            {/* Close Button */}
            <button 
              onClick={() => {
                setIsBookingOpen(false);
                setBookingConfirmed(false);
              }}
              className="absolute top-4 right-4 text-neutral-400 hover:text-white text-lg font-bold p-1"
            >
              ✕
            </button>

            {!bookingConfirmed ? (
              <form onSubmit={handleBookingSubmit} className="flex flex-col gap-4">
                <div className="text-center">
                  <h3 className="font-extrabold text-base text-blue-500">Book Tech Discovery Call</h3>
                  <p className={`text-[10px] mt-1 ${theme === 'dark' ? 'text-neutral-400' : 'text-neutral-500'}`}>
                    Let's review your tech infrastructure & brand goals in 15 mins.
                  </p>
                </div>

                <div className="flex flex-col gap-3 mt-2">
                  
                  {/* Service Target Selector */}
                  <div className="flex flex-col gap-1">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                      Primary Consultation focus
                    </label>
                    <select
                      value={bookingService}
                      onChange={(e) => setBookingService(e.target.value)}
                      className={`px-3 py-2 text-xs rounded-xl border focus:outline-none focus:ring-1 focus:ring-blue-500 ${
                        theme === 'dark' ? 'bg-neutral-950 border-neutral-800 text-white' : 'bg-neutral-50 border-neutral-200 text-neutral-900'
                      }`}
                    >
                      <option value="AI & Business Automation">AI & Business Automation</option>
                      <option value="Growth Marketing & Brand Authority">Growth Marketing & Paid Ads</option>
                      <option value="Complete Managed Tech (IT)">Managed IT & Cybersecurity</option>
                      <option value="Complete Agency Transformation (CMO/CTO)">Complete 360 Transformation</option>
                    </select>
                  </div>

                  {/* Name Input */}
                  <div className="flex flex-col gap-1">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">Your Full Name</label>
                    <input
                      type="text"
                      required
                      placeholder="Jane Doe"
                      value={bookingName}
                      onChange={(e) => setBookingName(e.target.value)}
                      className={`px-3 py-2 text-xs rounded-xl border focus:outline-none focus:ring-1 focus:ring-blue-500 ${
                        theme === 'dark' ? 'bg-neutral-950 border-neutral-800 text-white' : 'bg-neutral-50 border-neutral-200 text-neutral-900'
                      }`}
                    />
                  </div>

                  {/* Email Input */}
                  <div className="flex flex-col gap-1">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">Your Business Email</label>
                    <input
                      type="email"
                      required
                      placeholder="jane@company.com"
                      value={bookingEmail}
                      onChange={(e) => setBookingEmail(e.target.value)}
                      className={`px-3 py-2 text-xs rounded-xl border focus:outline-none focus:ring-1 focus:ring-blue-500 ${
                        theme === 'dark' ? 'bg-neutral-950 border-neutral-800 text-white' : 'bg-neutral-50 border-neutral-200 text-neutral-900'
                      }`}
                    />
                  </div>

                  {/* DateTime Pickers row */}
                  <div className="grid grid-cols-2 gap-2">
                    <div className="flex flex-col gap-1">
                      <label className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">Date</label>
                      <input
                        type="date"
                        required
                        value={bookingDate}
                        onChange={(e) => setBookingDate(e.target.value)}
                        className={`px-3 py-2 text-xs rounded-xl border focus:outline-none focus:ring-1 focus:ring-blue-500 ${
                          theme === 'dark' ? 'bg-neutral-950 border-neutral-800 text-white' : 'bg-neutral-50 border-neutral-200 text-neutral-900'
                        }`}
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">Time (PST)</label>
                      <input
                        type="time"
                        required
                        value={bookingTime}
                        onChange={(e) => setBookingTime(e.target.value)}
                        className={`px-3 py-2 text-xs rounded-xl border focus:outline-none focus:ring-1 focus:ring-blue-500 ${
                          theme === 'dark' ? 'bg-neutral-950 border-neutral-800 text-white' : 'bg-neutral-50 border-neutral-200 text-neutral-900'
                        }`}
                      />
                    </div>
                  </div>

                </div>

                <button
                  type="submit"
                  className="bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold py-2.5 rounded-xl transition-all shadow-md mt-2 active:scale-95"
                >
                  Secure Appointment Time
                </button>
              </form>
            ) : (
              <div className="flex flex-col items-center justify-center text-center gap-4 py-4">
                <div className="w-12 h-12 rounded-full bg-green-500/10 flex items-center justify-center text-green-500 text-2xl animate-bounce">
                  ✓
                </div>
                <div>
                  <h4 className="font-extrabold text-base text-green-500">Call Scheduled!</h4>
                  <p className={`text-[11px] mt-1.5 leading-relaxed ${theme === 'dark' ? 'text-neutral-300' : 'text-neutral-700'}`}>
                    Thank you <span className="font-bold">{bookingName}</span>. A calendar invitation has been fired to <span className="font-bold">{bookingEmail}</span> for <span className="font-bold text-blue-500">{bookingDate}</span> at <span className="font-bold text-blue-500">{bookingTime} PST</span>.
                  </p>
                  <p className="text-[10px] text-neutral-500 mt-2 italic">
                    Our LA-based operations representative will reach out shortly.
                  </p>
                </div>
                <button
                  onClick={() => {
                    setIsBookingOpen(false);
                    setBookingConfirmed(false);
                  }}
                  className="bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold px-6 py-2 rounded-xl transition-all shadow"
                >
                  Return to Bio
                </button>
              </div>
            )}

          </div>
        </div>
      )}

      {/* Dynamic Toast feedback message */}
      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 bg-neutral-900/90 text-blue-500 border border-blue-500/30 text-xs font-bold px-4 py-2.5 rounded-full shadow-2xl backdrop-blur-md z-50 animate-bounce">
          {toast}
        </div>
      )}

    </div>
  );
}