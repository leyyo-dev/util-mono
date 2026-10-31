import sanitizeHtml from 'sanitize-html';
import type { HtmlStripOptions, HtmlTool } from './types.ts';

/** An opening, closing or self-closing tag; comments and doctypes are not tags. */
const TAG = /<\/?[a-z][a-z0-9-]*(?:\s[^<>]*)?\/?>/i;

class HtmlToolImpl implements HtmlTool {
  hasTags(text: string): boolean {
    return TAG.test(text);
  }

  strip(text: string, options: HtmlStripOptions = {}): string {
    const allowedAttributes: Record<string, string[]> = {};
    for (const [tag, names] of Object.entries(options.allowedAttributes ?? {})) {
      allowedAttributes[tag] = [...names];
    }
    return sanitizeHtml(text, {
      allowedTags: [...(options.allowedTags ?? [])],
      allowedAttributes,
    });
  }
}

/** Finds and strips HTML tags; see `HtmlTool`. */
export const htmlTool: HtmlTool = new HtmlToolImpl();
