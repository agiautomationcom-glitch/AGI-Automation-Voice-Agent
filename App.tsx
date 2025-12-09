import React, { useState, useEffect, useRef } from 'react';
import { LiveStatus } from './types';
import { GeminiLiveClient } from './services/liveClient';
import { AudioVisualizer } from './components/AudioVisualizer';

const App: React.FC = () => {
  const [status, setStatus] = useState<LiveStatus>(LiveStatus.DISCONNECTED);
  const [error, setError] = useState<string | null>(null);
  const liveClientRef = useRef<GeminiLiveClient | null>(null);

  useEffect(() => {
    liveClientRef.current = new GeminiLiveClient({
      onStatusChange: setStatus,
      onError: (err) => setError(err.message),
      onAudioData: () => {} // Visualizer pulls directly from analyser
    });

    return () => {
      liveClientRef.current?.disconnect();
    };
  }, []);

  const handleToggleConnection = async () => {
    if (status === LiveStatus.CONNECTED || status === LiveStatus.CONNECTING) {
      liveClientRef.current?.disconnect();
    } else {
      setError(null);
      await liveClientRef.current?.connect();
    }
  };

  const isConnected = status === LiveStatus.CONNECTED;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center p-4">
      {/* Header */}
      <header className="w-full max-w-4xl flex justify-between items-center py-6 border-b border-slate-800 mb-8">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-sky-500 rounded-lg flex items-center justify-center shadow-lg shadow-sky-500/20">
            <i className="fa-solid fa-robot text-white text-xl"></i>
          </div>
          <div>
            <h1 className="text-xl font-bold bg-gradient-to-r from-sky-400 to-indigo-400 bg-clip-text text-transparent">
              AGI Automation Hub
            </h1>
            <p className="text-xs text-slate-400 font-medium tracking-wide">AI-POWERED WORKFORCE</p>
          </div>
        </div>
        <div className={`px-3 py-1 rounded-full text-xs font-semibold flex items-center gap-2 ${isConnected ? 'bg-green-500/10 text-green-400 border border-green-500/30' : 'bg-slate-800 text-slate-400 border border-slate-700'}`}>
          <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-400 animate-pulse' : 'bg-slate-500'}`}></div>
          {status === LiveStatus.CONNECTING ? 'CONNECTING...' : isConnected ? 'LIVE AGENT' : 'OFFLINE'}
        </div>
      </header>

      {/* Main Content */}
      <main className="w-full max-w-md flex-1 flex flex-col items-center justify-center gap-8 relative z-10">
        
        {/* Agent Card */}
        <div className="w-full bg-slate-900 border border-slate-800 rounded-3xl p-8 shadow-2xl relative overflow-hidden">
          {/* Background decoration */}
          <div className="absolute top-0 right-0 w-64 h-64 bg-sky-500/5 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2"></div>
          
          <div className="relative z-10 text-center flex flex-col items-center">
            
            {/* Avatar */}
            <div className={`w-32 h-32 rounded-full border-4 flex items-center justify-center mb-6 transition-all duration-500 ${isConnected ? 'border-sky-500 blob-pulse' : 'border-slate-700 grayscale'}`}>
              <img 
                src="https://picsum.photos/200/200?grayscale" 
                alt="Vaani AI" 
                className="w-full h-full rounded-full object-cover"
              />
            </div>

            <h2 className="text-2xl font-bold text-white mb-1">Vaani</h2>
            <p className="text-sky-400 font-medium mb-6">Virtual Sales Assistant</p>

            {/* Visualizer */}
            <div className="w-full mb-8">
              <AudioVisualizer 
                analyser={liveClientRef.current?.analyser || null} 
                status={status} 
              />
            </div>

            {/* Controls */}
            <button
              onClick={handleToggleConnection}
              disabled={status === LiveStatus.CONNECTING}
              className={`
                w-20 h-20 rounded-full flex items-center justify-center text-3xl transition-all duration-300 shadow-xl
                ${isConnected 
                  ? 'bg-red-500 hover:bg-red-600 text-white shadow-red-500/30 rotate-0' 
                  : 'bg-white hover:bg-sky-50 text-slate-900 shadow-white/10 hover:scale-105'
                }
              `}
            >
              <i className={`fa-solid ${isConnected ? 'fa-phone-slash' : 'fa-microphone'}`}></i>
            </button>
            <p className="mt-4 text-slate-400 text-sm">
              {status === LiveStatus.CONNECTING ? 'Connecting to secure line...' : 
               isConnected ? 'Tap to end call' : 'Tap to speak with Vaani'}
            </p>

            {error && (
              <div className="mt-4 p-3 bg-red-500/10 border border-red-500/20 rounded-lg text-red-400 text-sm">
                <i className="fa-solid fa-triangle-exclamation mr-2"></i>
                {error}
              </div>
            )}
          </div>
        </div>

        {/* Info Grid */}
        <div className="grid grid-cols-2 gap-4 w-full">
          <InfoCard icon="fa-robot" title="Automation" desc="Chatbots & Workflow" />
          <InfoCard icon="fa-headset" title="Support" desc="24/7 AI Agents" />
        </div>

      </main>

      {/* Footer / Contact */}
      <footer className="mt-8 text-center text-slate-500 text-sm pb-6">
        <div className="flex flex-col items-center gap-2 mb-4">
            <p className="font-semibold text-slate-400">Need human assistance?</p>
            <div className="flex gap-4">
                <a href="tel:+919811955444" className="hover:text-sky-400 transition-colors"><i className="fa-solid fa-phone mr-1"></i> +91 98119 55444</a>
                <a href="tel:+919289797499" className="hover:text-sky-400 transition-colors"><i className="fa-solid fa-phone mr-1"></i> +91 92897 97499</a>
            </div>
        </div>
        <p>B-5/98, Ground Floor, Yamuna Vihar, Delhi 110053</p>
        <p className="text-xs mt-2 opacity-50">Powered by Google Gemini 2.5 Live API</p>
      </footer>
    </div>
  );
};

const InfoCard: React.FC<{icon: string, title: string, desc: string}> = ({ icon, title, desc }) => (
  <div className="bg-slate-900/50 border border-slate-800 p-4 rounded-2xl flex flex-col items-center text-center hover:bg-slate-800/50 transition-colors cursor-default">
    <i className={`fa-solid ${icon} text-sky-500 text-xl mb-2`}></i>
    <h3 className="font-semibold text-slate-200 text-sm">{title}</h3>
    <p className="text-xs text-slate-500">{desc}</p>
  </div>
);

export default App;