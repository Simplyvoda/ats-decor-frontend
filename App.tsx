import React, {useEffect, useRef} from 'react';
import {Linking} from 'react-native';
import {
  DarkTheme,
  DefaultTheme,
  NavigationContainer,
  Theme,
  useNavigationContainerRef,
} from '@react-navigation/native';
import AppNavigator from './src/navigation/AppNavigator';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';
import ThemedToast from './src/components/molecules/ThemedToast';
import {UserProvider, useUserContext} from './src/context/UserContext';
import {PlanProvider} from './src/context/PlanContext';
import UpgradeSheet from './src/components/shared/UpgradeSheet';
import FeedbackSheet from './src/components/shared/FeedbackSheet';
import {FeedbackPromptProvider} from './src/context/FeedbackPromptContext';
import {
  extractAuthError,
  extractRecoveryToken,
  extractVerifiedSession,
} from './src/utils/deepLinking';
import * as Sentry from '@sentry/react-native';
import {applyAnalyticsPreference, track} from './src/services/analytics';
import {useTheme} from './src/theme/useTheme';
import {ThemeColors} from './src/theme/colors';
import {ThemePreferenceProvider} from './src/theme/ThemePreference';
import {showFatalErrors} from './src/utils/showFatalErrors';
import ErrorBoundary from './src/components/shared/ErrorBoundary';

// React Navigation's own colours (screen backgrounds during transitions,
// default header/tab colours) built from the app's theme, so nothing
// flashes white between screens in dark mode.
const navigationTheme = (isDark: boolean, c: ThemeColors): Theme => {
  const base = isDark ? DarkTheme : DefaultTheme;
  return {
    ...base,
    colors: {
      ...base.colors,
      primary: c.brand,
      background: c.background,
      card: c.surface,
      text: c.textPrimary,
      border: c.border,
      notification: c.brand,
    },
  };
};

// Confirmed via the build 66/67/68 tests that neither Sentry.init() nor the
// double Sentry.wrap() were the launch-crash cause — that was a broken JS
// bundling script (fixed separately). Safe to re-enable.
Sentry.init({
  dsn: 'https://3ebba0aa6c9d687851fa970a8c58f2d3@o4512024176361472.ingest.de.sentry.io/4512024193531984',

  // Adds more context data to events (IP address, cookies, user, etc.)
  // For more information, visit: https://docs.sentry.io/platforms/react-native/data-management/data-collected/
  sendDefaultPii: true,

  // Enable Logs
  enableLogs: true,

  // Session Replay (screen recordings) is OFF: it could record the live
  // camera on the scan screen, which the privacy policy says never
  // happens, and the <Mask> that hid it stopped scans from starting.
  // Crash and error reports are unaffected. Turn back on only with
  // masking tested on a device.
  replaysSessionSampleRate: 0,
  replaysOnErrorSampleRate: 0,
  integrations: [Sentry.feedbackIntegration()],

  // uncomment the line below to enable Spotlight (https://spotlightjs.com)
  // spotlight: __DEV__,
});

// TEMPORARY: show crash messages on screen in TestFlight builds.
showFatalErrors();

// Apply a saved "analytics off" before any event can be sent.
applyAnalyticsPreference();

// Lives inside UserProvider (not App itself) so it can call
// signInFromSession when a signup-confirmation link comes in.
function AppContent() {
  const navigationRef = useNavigationContainerRef();
  const pendingUrlRef = useRef<string | null>(null);
  // Last screen sent to analytics, so re-renders don't log it twice.
  const lastScreenRef = useRef<string | undefined>(undefined);
  const logScreen = () => {
    const name = navigationRef.getCurrentRoute()?.name;
    if (name && name !== lastScreenRef.current) {
      lastScreenRef.current = name;
      track.screen(name);
    }
  };
  const {signInFromSession} = useUserContext();
  const {isDark, colors} = useTheme();

  const handleDeepLink = async (url: string | null) => {
    const verified = extractVerifiedSession(url);
    if (verified) {
      try {
        await signInFromSession(verified.accessToken, verified.refreshToken);
        Toast.show({
          type: 'success',
          text1: 'Email confirmed',
          text2: 'Welcome to Pladomus!',
        });
      } catch (err: any) {
        Toast.show({
          type: 'error',
          text1: 'Could not complete verification',
          text2: err.response?.data?.message || err.message,
        });
      }
      return;
    }

    const authError = extractAuthError(url);
    if (authError) {
      Toast.show({
        type: 'error',
        text1: 'Verification link expired',
        text2: authError,
      });
      return;
    }

    const accessToken = extractRecoveryToken(url);
    if (!accessToken) {
      return;
    }
    if (navigationRef.isReady()) {
      (navigationRef as any).navigate('Auth', {
        screen: 'SetPassword',
        params: {accessToken},
      });
    } else {
      pendingUrlRef.current = url;
    }
  };

  useEffect(() => {
    Linking.getInitialURL().then(handleDeepLink);
    const subscription = Linking.addEventListener('url', ({url}) =>
      handleDeepLink(url),
    );
    return () => subscription.remove();
  }, []);

  return (
    <NavigationContainer
      ref={navigationRef}
      theme={navigationTheme(isDark, colors)}
      onStateChange={logScreen}
      onReady={() => {
        logScreen();
        if (pendingUrlRef.current) {
          handleDeepLink(pendingUrlRef.current);
          pendingUrlRef.current = null;
        }
      }}>
      <ErrorBoundary
        // Drop the screen that broke, so it isn't drawn again straight away.
        onRecover={() => {
          const state = navigationRef.getRootState();
          if (state && state.routes.length > 1) {
            navigationRef.resetRoot({
              ...state,
              index: state.routes.length - 2,
              routes: state.routes.slice(0, -1),
            } as any);
          }
        }}>
        <AppNavigator />
      </ErrorBoundary>
      <UpgradeSheet
        onSeePlans={() =>
          (navigationRef as any).navigate('Settings', {screen: 'Shopping'})
        }
      />
      <FeedbackSheet />
    </NavigationContainer>
  );
}

export default Sentry.wrap(function App() {
  return (
    <SafeAreaProvider>
      <ThemePreferenceProvider>
        <UserProvider>
          <PlanProvider>
            <FeedbackPromptProvider>
              <AppContent />
              <ThemedToast />
            </FeedbackPromptProvider>
          </PlanProvider>
        </UserProvider>
      </ThemePreferenceProvider>
    </SafeAreaProvider>
  );
});
