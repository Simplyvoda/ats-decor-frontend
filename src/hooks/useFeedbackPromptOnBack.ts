import {useEffect} from 'react';
import {useNavigation} from '@react-navigation/native';
import {useFeedbackPrompt} from '../context/FeedbackPromptContext';

const BACK_ACTIONS = ['GO_BACK', 'POP', 'POP_TO_TOP'];

// Asks for the beta feedback popup when the user backs out of this screen
// (back button, swipe back). Not when the flow moves on (e.g. a finished
// scan replaced by Save Room), so the popup never lands mid-flow.
export default function useFeedbackPromptOnBack() {
  const navigation = useNavigation();
  const {requestFeedbackPrompt} = useFeedbackPrompt();

  useEffect(
    () =>
      navigation.addListener('beforeRemove', e => {
        if (BACK_ACTIONS.includes(e.data.action.type)) {
          requestFeedbackPrompt();
        }
      }),
    [navigation, requestFeedbackPrompt],
  );
}
