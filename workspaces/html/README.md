<!-- prettier-ignore-start -->
<!-- banner:start -->
```text
             ░██   ░██░██       ░██         ░██                  ░██
             ░██      ░██       ░██         ░██                  ░██
░██    ░██░████████░██░██       ░████████░████████░█████████████ ░██
░██    ░██   ░██   ░██░██░██████░██    ░██  ░██   ░██   ░██   ░██░██
░██    ░██   ░██   ░██░██       ░██    ░██  ░██   ░██   ░██   ░██░██
░██   ░███   ░██   ░██░██       ░██    ░██  ░██   ░██   ░██   ░██░██
 ░█████░██    ░████░██░██       ░██    ░██   ░████░██   ░██   ░██░██
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 html
🟩 sanitize
🟩 stable

🟦 typescript

🟥 x-be-component
🟥 x-mr-child

Stability: stable — follows semantic versioning from 1.0.

# @leyyo/util-html

Finds and strips HTML tags in texts, e.g. in what users write, on the `sanitize-html` library.

```ts
import { htmlTool } from '@leyyo/util-html';

htmlTool.hasTags('a <b>bold</b> word'); // true
htmlTool.strip('<p>Hello <b>world</b></p><script>alert(1)</script>'); // 'Hello world'
htmlTool.strip('<p onclick="x()">Hi <b class="c">there</b></p>', { allowedTags: ['b'] }); // 'Hi <b>there</b>'
htmlTool.strip('<a href="https://leyyo.dev" onclick="x()">go</a>', {
  allowedTags: ['a'],
  allowedAttributes: { a: ['href'] },
}); // '<a href="https://leyyo.dev">go</a>'
```

- `hasTags(text)` finds opening, closing and self-closing tags; comments, doctypes and a lone
  `1 < 2` are not tags.
- `strip(text, options)` removes every tag except `allowedTags`, and every attribute except
  `allowedAttributes`; the content of `script`, `style` and similar tags goes too.
- The answer of `strip` is still HTML: `&`, `<` and `>` of the text are escaped
  (`Tom & Jerry` becomes `Tom &amp; Jerry`), so it can be shown as the content of an element as
  it is. Quotes are not escaped: inside an attribute value, escape it for the attribute.

## Install

```bash
npm install @leyyo/core @leyyo/util-html
```

`@leyyo/core` is a peer dependency, so the process holds one copy of it.
