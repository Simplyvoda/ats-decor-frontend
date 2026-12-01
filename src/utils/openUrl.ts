import {Linking, NativeModules} from 'react-native';
import Toast from 'react-native-toast-message';

// Opens a web page in Apple's in-app Safari sheet (native SafariViewModule),
// so the user stays in the app. Falls back to the default browser if the
// native module isn't there (e.g. an old build). http/https links only.
export async function openUrl(url: string): Promise<void> {
  try {
    const safari = NativeModules.SafariViewModule;
    if (safari?.open) {
      await safari.open(url);
      return;
    }
    await Linking.openURL(url);
  } catch {
    Toast.show({
      type: 'error',
      text1: 'Could not open the page',
      text2: url,
    });
  }
}
