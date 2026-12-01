import React, {useRef, useState} from 'react';
import {
  ActivityIndicator,
  NativeModules,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useNavigation} from '@react-navigation/native';
import {Check, ChevronLeft, RotateCcw} from 'lucide-react-native';
import Toast from 'react-native-toast-message';
import RoomPlanView, {
  abortScanningCommand,
  resetScanningCommand,
  startScanningCommand,
  stopScanningCommand,
  type ScanStatus,
} from '../components/RoomScanner/RoomPlanView.native';
import {INCLUDE_FURNITURE_IN_SCANS} from '../config/scan';
import {SCAN_TOUR} from '../config/tours';
import GuidedTour from '../components/shared/GuidedTour';
import ScanConsentGate from '../components/RoomScanner/ScanConsentGate';
import {useUserContext} from '../context/UserContext';
import {goBack} from '../utils/navigation';
import {track} from '../services/analytics';
import useFeedbackPromptOnBack from '../hooks/useFeedbackPromptOnBack';

const {RealityKitModule} = NativeModules;
const ACCENT = '#C4A962';

export default function ScannerScreen() {
  const ref = useRef(null);
  // When the current scan started, for scan_completed's duration.
  const scanStartedAt = useRef(0);
  const navigation = useNavigation();
  // Beta feedback popup when the user leaves without finishing a scan.
  useFeedbackPromptOnBack();
  // The scan started but the camera sends no picture (e.g. the camera is in
  // use by a call, or the iPhone's camera service is stuck until a restart).
  const [cameraProblem, setCameraProblem] = useState(false);
  const onScanStatus = ({nativeEvent: {step}}: {nativeEvent: ScanStatus}) => {
    if (step === 'noCameraFrames') {
      setCameraProblem(true);
    } else if (step === 'cameraFrames') {
      setCameraProblem(false);
    }
  };
  // processing = the scan is stopped and the 3D file is being written.
  const [{scanning, processing}, setScan] = useState({
    scanning: false,
    processing: false,
  });
  const {user, completeTour} = useUserContext();
  // Skipping hides the scan tips until the next visit to this screen.
  const [tourSkipped, setTourSkipped] = useState(false);
  const showTour = user?.first_scan_completed === false && !tourSkipped;

  const onExportComplete = (e: {
    nativeEvent: {json?: string; fileUrl?: string; error?: string};
  }) => {
    const {fileUrl, error, json} = e.nativeEvent;
    setScan(s => ({...s, processing: false}));

    // No fileUrl means the native export failed — navigating to the viewer
    // with nothing to load would just show a broken screen.
    if (error || !fileUrl) {
      track.scanFailed(error ?? 'no file');
      setScan({scanning: false, processing: false});
      Toast.show({
        type: 'error',
        text1: 'Scan processing failed',
        text2: error ?? 'Please try scanning again',
      });
      return;
    }

    track.scanCompleted((Date.now() - scanStartedAt.current) / 1000);

    // Every scan is saved as a room before any designing starts. Replace
    // (not push) so going back from Save Room doesn't land mid-scan.
    (navigation as any).replace('SaveRoom', {
      source: 'scanned',
      modelFileUrl: fileUrl,
      scanData: json,
    });
  };

  const startScan = () => {
    startScanningCommand(ref);
    scanStartedAt.current = Date.now();
    track.scanStarted();
    setScan(s => ({...s, scanning: true}));
  };

  const resetScan = () => {
    setCameraProblem(false);
    resetScanningCommand(ref);
    scanStartedAt.current = Date.now();
  };

  const finishScan = () => {
    setScan(s => ({...s, processing: true}));
    stopScanningCommand(ref);
  };

  const onBackPress = () => {
    if (scanning) {
      // Abort (not stop): ends the session with no export, so leaving
      // mid-scan never triggers onExportComplete.
      abortScanningCommand(ref);
    }
    goBack(navigation);
  };

  const loadSavedRoomDev = async () => {
    try {
      const url = await RealityKitModule.getSavedRoomUrl();
      (navigation as any).navigate('ARViewer', {modelUrl: url});
    } catch {
      console.warn('[Dev] No savedRoom.usdz found — scan a room first');
    }
  };

  return (
    // The scanner (and so the camera) only appears once both consents are in.
    <ScanConsentGate>
      <View style={styles.root}>
        {/* No Sentry <Mask> around the camera; session replay is off
            instead (App.tsx), so the live camera is never recorded. */}
        <RoomPlanView
          ref={ref}
          style={StyleSheet.absoluteFill}
          includeFurniture={INCLUDE_FURNITURE_IN_SCANS}
          onExportComplete={onExportComplete}
          onScanStatus={onScanStatus}
        />

        {/* Corner brackets — pure decoration */}
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <View style={[styles.corner, styles.cornerTL]} />
          <View style={[styles.corner, styles.cornerTR]} />
          <View style={[styles.corner, styles.cornerBL]} />
          <View style={[styles.corner, styles.cornerBR]} />
        </View>

        {/* Top overlay */}
        <SafeAreaView style={styles.topOverlay} pointerEvents="box-none">
          <View style={styles.topRow} pointerEvents="box-none">
            <TouchableOpacity style={styles.backBtn} onPress={onBackPress}>
              <ChevronLeft color="white" size={24} />
            </TouchableOpacity>
            <Text style={styles.title}>Scan Room</Text>
            <View style={styles.backBtnSpacer} />
          </View>
        </SafeAreaView>

        {/* Bottom overlay */}
        <SafeAreaView style={styles.bottomOverlay} pointerEvents="box-none">
          <Text style={styles.caption}>
            Slowly turn your camera to capture your room
          </Text>

          <View style={styles.controlRow}>
            <TouchableOpacity
              style={[styles.sideBtn, !scanning && styles.sideBtnDisabled]}
              disabled={!scanning}
              onPress={resetScan}>
              <RotateCcw color="#333" size={20} />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.shutterOuter}
              disabled={scanning}
              onPress={startScan}>
              <View
                style={[
                  styles.shutterInner,
                  scanning && styles.shutterInnerDisabled,
                ]}
              />
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.sideBtn, !scanning && styles.sideBtnDisabled]}
              disabled={!scanning}
              onPress={finishScan}>
              <Check color="#333" size={20} />
            </TouchableOpacity>
          </View>

          {/* Dev-only: skip scanning by loading the last saved room. __DEV__ is
            the JS twin of the native #if DEBUG — stripped from release
            bundles by the bundler, not by someone remembering to delete it. */}
          {__DEV__ && (
            <TouchableOpacity
              onPress={loadSavedRoomDev}
              hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}>
              <Text style={styles.devLink}>[Dev] Load saved room</Text>
            </TouchableOpacity>
          )}
        </SafeAreaView>

        {cameraProblem && !processing && (
          <View style={styles.cameraProblem}>
            <View style={styles.cameraProblemCard}>
              <Text style={styles.cameraProblemTitle}>
                The camera didn’t start
              </Text>
              <Text style={styles.cameraProblemText}>
                End any calls and close other apps that might be using the
                camera, then try again. If it still doesn’t start, restart your
                iPhone.
              </Text>
              <TouchableOpacity
                style={styles.cameraProblemButton}
                onPress={resetScan}>
                <Text style={styles.cameraProblemButtonText}>Try again</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={onBackPress}>
                <Text style={styles.cameraProblemBack}>Go back</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {processing && (
          <View style={styles.processingOverlay} pointerEvents="auto">
            <ActivityIndicator color="white" size="large" />
            <Text style={styles.processingText}>Finishing scan…</Text>
          </View>
        )}

        <GuidedTour
          visible={showTour}
          steps={SCAN_TOUR}
          finishLabel="Start scanning"
          onFinish={() => completeTour('first_scan_completed')}
          onSkip={() => setTourSkipped(true)}
        />
      </View>
    </ScanConsentGate>
  );
}

const styles = StyleSheet.create({
  root: {flex: 1, backgroundColor: '#000'},

  corner: {position: 'absolute', width: 28, height: 28, borderColor: 'white'},
  cornerTL: {
    top: 110,
    left: 24,
    borderTopWidth: 3,
    borderLeftWidth: 3,
    borderTopLeftRadius: 6,
  },
  cornerTR: {
    top: 110,
    right: 24,
    borderTopWidth: 3,
    borderRightWidth: 3,
    borderTopRightRadius: 6,
  },
  cornerBL: {
    bottom: 180,
    left: 24,
    borderBottomWidth: 3,
    borderLeftWidth: 3,
    borderBottomLeftRadius: 6,
  },
  cornerBR: {
    bottom: 180,
    right: 24,
    borderBottomWidth: 3,
    borderRightWidth: 3,
    borderBottomRightRadius: 6,
  },

  topOverlay: {position: 'absolute', top: 0, left: 0, right: 0},
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.4)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  backBtnSpacer: {width: 40, height: 40},
  title: {
    flex: 1,
    textAlign: 'center',
    color: 'white',
    fontSize: 17,
    fontWeight: '600',
  },

  bottomOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    paddingBottom: 12,
  },
  caption: {
    color: 'white',
    fontSize: 14,
    marginBottom: 20,
    textAlign: 'center',
    paddingHorizontal: 32,
    textShadowColor: 'rgba(0,0,0,0.6)',
    textShadowRadius: 4,
  },

  controlRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 32,
    marginBottom: 12,
  },
  sideBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'white',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.12,
    shadowRadius: 6,
    elevation: 4,
  },
  sideBtnDisabled: {opacity: 0.35},

  shutterOuter: {
    width: 76,
    height: 76,
    borderRadius: 38,
    borderWidth: 4,
    borderColor: 'white',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterInner: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: ACCENT,
  },
  shutterInnerDisabled: {opacity: 0.4},

  devLink: {color: 'rgba(255,255,255,0.5)', fontSize: 11, marginTop: 4},

  cameraProblem: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    paddingHorizontal: 24,
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  cameraProblemCard: {
    backgroundColor: 'white',
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
  },
  cameraProblemTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#1A1A1A',
    marginBottom: 8,
    textAlign: 'center',
  },
  cameraProblemText: {
    fontSize: 15,
    lineHeight: 21,
    color: '#444',
    textAlign: 'center',
    marginBottom: 16,
  },
  cameraProblemButton: {
    alignSelf: 'stretch',
    backgroundColor: ACCENT,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginBottom: 6,
  },
  cameraProblemButtonText: {color: 'white', fontSize: 16, fontWeight: '600'},
  cameraProblemBack: {color: '#666', fontSize: 15, paddingVertical: 8},
  processingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  processingText: {
    color: 'white',
    marginTop: 12,
    fontSize: 16,
    fontWeight: '600',
  },
  processingSubtext: {
    color: 'rgba(255,255,255,0.75)',
    marginTop: 4,
    fontSize: 14,
  },
});
