import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {BETA_FEEDBACK_URL} from '../config/feedback';
import {openUrl} from '../utils/openUrl';

// Beta feedback popup: after a tester finishes or leaves a main action
// (room saved, scan closed, 3D planner left…), screens call
// requestFeedbackPrompt(). The sheet keeps coming back until they tap
// "Give Feedback" once; that is remembered on the device for good.
const GIVEN_KEY = 'beta_feedback_given';
// Don't show it again within this window, so quickly leaving several
// screens in a row doesn't pop it up each time.
const COOLDOWN_MS = 2 * 60 * 1000;
// Wait for screen changes and other popups to finish first.
const SHOW_DELAY_MS = 800;

type FeedbackPromptValue = {
  visible: boolean;
  requestFeedbackPrompt: () => void;
  giveFeedback: () => void;
  later: () => void;
  openFeedbackForm: () => Promise<void>;
};

const FeedbackPromptContext = createContext<FeedbackPromptValue | null>(null);

export function FeedbackPromptProvider({children}: {children: React.ReactNode}) {
  const [visible, setVisible] = useState(false);
  const given = useRef(false);
  const lastShownAt = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    AsyncStorage.getItem(GIVEN_KEY)
      .then(v => {
        given.current = v === '1';
      })
      .catch(() => {});
    return () => {
      if (timer.current) {
        clearTimeout(timer.current);
      }
    };
  }, []);

  const requestFeedbackPrompt = useCallback(() => {
    if (given.current || timer.current) {
      return;
    }
    if (Date.now() - lastShownAt.current < COOLDOWN_MS) {
      return;
    }
    timer.current = setTimeout(() => {
      timer.current = null;
      if (given.current) {
        return;
      }
      lastShownAt.current = Date.now();
      setVisible(true);
    }, SHOW_DELAY_MS);
  }, []);

  const markGiven = useCallback(() => {
    given.current = true;
    AsyncStorage.setItem(GIVEN_KEY, '1').catch(() => {});
  }, []);

  const giveFeedback = useCallback(() => {
    markGiven();
    setVisible(false);
  }, [markGiven]);

  const later = useCallback(() => setVisible(false), []);

  // From the Settings row: open the form straight away. Opening it there
  // also counts as feedback given, so the popup stops.
  const openFeedbackForm = useCallback(() => {
    markGiven();
    return openUrl(BETA_FEEDBACK_URL);
  }, [markGiven]);

  const value = useMemo(
    () => ({visible, requestFeedbackPrompt, giveFeedback, later, openFeedbackForm}),
    [visible, requestFeedbackPrompt, giveFeedback, later, openFeedbackForm],
  );

  return (
    <FeedbackPromptContext.Provider value={value}>
      {children}
    </FeedbackPromptContext.Provider>
  );
}

export function useFeedbackPrompt(): FeedbackPromptValue {
  const ctx = useContext(FeedbackPromptContext);
  if (!ctx) {
    throw new Error('useFeedbackPrompt must be used inside FeedbackPromptProvider');
  }
  return ctx;
}
