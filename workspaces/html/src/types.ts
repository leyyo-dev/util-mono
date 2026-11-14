/** Options of `htmlTool.strip`. */
export interface HtmlStripOptions {
  /** Tags that stay, e.g. `['b', 'i', 'a']`; none by default. */
  readonly allowedTags?: readonly string[];
  /** Attributes that stay on the allowed tags, per tag, e.g. `{ a: ['href'] }`; none by default. */
  readonly allowedAttributes?: Readonly<Record<string, readonly string[]>>;
}

/** Finds and strips HTML tags in texts, e.g. in what users write. */
export interface HtmlTool {
  /** Whether `text` holds an HTML tag (an opening, closing or self-closing one). */
  hasTags(text: string): boolean;
  /**
   * `text` without its tags; the content of `script`, `style` and similar tags goes too. The
   * answer is still HTML: `&`, `<` and `>` of the text are escaped, so it can be shown as the
   * content of an element as it is. Quotes stay as they are: the answer is not safe inside an
   * attribute value; escape it for the attribute there.
   */
  strip(text: string, options?: HtmlStripOptions): string;
}
