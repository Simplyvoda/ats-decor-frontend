import React from 'react';
import {Modal, Pressable, Text, TouchableOpacity, View} from 'react-native';
import {MessageSquare} from 'lucide-react-native';
import {useFeedbackPrompt} from '../../context/FeedbackPromptContext';
import {BETA_FEEDBACK_URL} from '../../config/feedback';
import {openUrl} from '../../utils/openUrl';
import {makeStyles, useTheme} from '../../theme/useTheme';
import useAfterModalClose from '../../hooks/useAfterModalClose';

// Beta feedback popup (see FeedbackPromptContext). "Give Feedback" opens
// the Google Form in the in-app Safari sheet, once this sheet has closed:
// iOS can't show Safari over a Modal that is still on screen.
export default function FeedbackSheet() {
  const styles = useStyles();
  const {colors} = useTheme();
  const {visible, giveFeedback, later} = useFeedbackPrompt();
  const afterClose = useAfterModalClose();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onDismiss={afterClose.onDismiss}
      onRequestClose={later}>
      <Pressable style={styles.backdrop} onPress={later}>
        <Pressable style={styles.sheet}>
          <View style={styles.handle} />
          <View style={styles.iconWrap}>
            <MessageSquare size={28} color={colors.brand} />
          </View>
          <Text style={styles.title}>Quick 30-second feedback?</Text>
          <Text style={styles.body}>
            You're testing an early version of PlaDomus. Tell us what worked or
            felt confusing so we can fix it.
          </Text>
          <TouchableOpacity
            style={styles.primary}
            onPress={() => {
              giveFeedback();
              afterClose.run(() => openUrl(BETA_FEEDBACK_URL));
            }}>
            <Text style={styles.primaryText}>Give Feedback</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.secondary} onPress={later}>
            <Text style={styles.secondaryText}>Later</Text>
          </TouchableOpacity>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
const useStyles = makeStyles(c => ({
  backdrop: {flex: 1, backgroundColor: c.overlay, justifyContent: 'flex-end'},
  sheet: {
    backgroundColor: c.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 40,
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: c.borderStrong,
    marginBottom: 20,
  },
  iconWrap: {
    alignSelf: 'center',
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: c.brandSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  title: {
    fontFamily: 'Cormorant Garamond',
    fontSize: 26,
    fontWeight: '600',
    color: c.textPrimary,
    textAlign: 'center',
    marginBottom: 8,
  },
  body: {
    fontFamily: 'DM Sans',
    fontSize: 15,
    lineHeight: 22,
    color: c.textSecondary,
    textAlign: 'center',
    marginBottom: 24,
  },
  primary: {
    backgroundColor: c.brand,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  primaryText: {
    fontFamily: 'DM Sans',
    fontSize: 16,
    fontWeight: '600',
    color: c.onBrand,
  },
  secondary: {alignItems: 'center', paddingVertical: 14, marginTop: 4},
  secondaryText: {fontFamily: 'DM Sans', fontSize: 16, color: c.textPrimary},
}));
