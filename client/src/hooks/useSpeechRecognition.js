import { useState, useRef, useCallback, useEffect } from 'react';

export function useSpeechRecognition({ onTranscriptUpdate, onVoiceCommand } = {}) {
  const SpeechRecognition =
    typeof window !== 'undefined'
      ? window.SpeechRecognition || window.webkitSpeechRecognition
      : null;

  const isSupported = Boolean(SpeechRecognition);
  const [isListening, setIsListening] = useState(false);
  const [finalTranscript, setFinalTranscript] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [error, setError] = useState('');

  const recognitionRef = useRef(null);
  const shouldKeepListeningRef = useRef(false);
  const finalRef = useRef('');
  const langRef = useRef('ml-IN');
  const onTranscriptRef = useRef(onTranscriptUpdate);
  const onCommandRef = useRef(onVoiceCommand);

  onTranscriptRef.current = onTranscriptUpdate;
  onCommandRef.current = onVoiceCommand;

  const detectCommand = useCallback((phrase) => {
    const p = phrase.toLowerCase().trim();
    if (!p || !onCommandRef.current) return;
    if (/\b(start scrolling|start prompter|resume scroll)\b/.test(p)) {
      onCommandRef.current('PLAY');
    } else if (/\b(stop scrolling|pause scrolling|pause prompter)\b/.test(p)) {
      onCommandRef.current('PAUSE');
    } else if (/\b(faster|speed up)\b/.test(p)) {
      onCommandRef.current('FASTER');
    } else if (/\b(slower|slow down)\b/.test(p)) {
      onCommandRef.current('SLOWER');
    } else if (/\b(reset prompter|back to top)\b/.test(p)) {
      onCommandRef.current('RESET');
    }
  }, []);

  const startListening = useCallback(
    (lang = 'ml-IN') => {
      if (!SpeechRecognition) {
        setError('Web Speech API is not supported in this browser. Try Chrome or Edge.');
        return;
      }
      setError('');
      langRef.current = lang;
      shouldKeepListeningRef.current = true;

      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
      }

      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = lang;

      recognition.onstart = () => {
        setIsListening(true);
      };

      recognition.onresult = (event) => {
        let interim = '';
        let newlyFinal = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i];
          const text = result[0]?.transcript || '';
          if (result.isFinal) {
            newlyFinal += text + ' ';
            detectCommand(text);
          } else {
            interim += text;
          }
        }

        if (newlyFinal) {
          finalRef.current = (finalRef.current + ' ' + newlyFinal).trim();
          setFinalTranscript(finalRef.current);
        }
        setInterimTranscript(interim);

        const combined = `${finalRef.current} ${interim}`.trim();
        if (onTranscriptRef.current) {
          onTranscriptRef.current(combined, newlyFinal.trim());
        }
      };

      recognition.onerror = (event) => {
        if (event.error === 'no-speech' || event.error === 'aborted') return;
        setError(`Speech recognition error: ${event.error}`);
      };

      recognition.onend = () => {
        if (shouldKeepListeningRef.current) {
          try {
            recognition.start();
          } catch {
            setIsListening(false);
          }
        } else {
          setIsListening(false);
        }
      };

      recognitionRef.current = recognition;
      try {
        recognition.start();
      } catch (err) {
        setError(err.message || 'Failed to start speech recognition.');
      }
    },
    [SpeechRecognition, detectCommand]
  );

  const stopListening = useCallback(() => {
    shouldKeepListeningRef.current = false;
    setIsListening(false);
    setInterimTranscript('');
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
    }
  }, []);

  const resetTranscript = useCallback(() => {
    finalRef.current = '';
    setFinalTranscript('');
    setInterimTranscript('');
  }, []);

  useEffect(() => {
    return () => {
      shouldKeepListeningRef.current = false;
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  return {
    isSupported,
    isListening,
    finalTranscript,
    interimTranscript,
    combinedTranscript: `${finalTranscript} ${interimTranscript}`.trim(),
    error,
    startListening,
    stopListening,
    resetTranscript,
  };
}
