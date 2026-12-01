import {LEGAL_URLS, LegalDoc} from '../config/legal';
import {openUrl} from './openUrl';

// Opens the Terms of Use or Privacy Policy in Apple's in-app Safari sheet.
export function openLegal(doc: LegalDoc): Promise<void> {
  return openUrl(LEGAL_URLS[doc]);
}
