import { describe, expect, it } from 'vitest';
import { htmlTool } from '@leyyo/util-html';

describe('[1.1] hasTags', () => {
  it('[1.1.1] opening, closing and self-closing tags', () => {
    expect(htmlTool.hasTags('a <b>bold</b> word')).toBe(true);
    expect(htmlTool.hasTags('line<br/>break')).toBe(true);
    expect(htmlTool.hasTags('</div>')).toBe(true);
    expect(htmlTool.hasTags('<a href="x">link</a>')).toBe(true);
  });

  it('[1.1.2] texts without tags', () => {
    expect(htmlTool.hasTags('1 < 2 and 3 > 2')).toBe(false);
    expect(htmlTool.hasTags('<!-- a comment -->')).toBe(false);
    expect(htmlTool.hasTags('plain text')).toBe(false);
  });
});

describe('[1.2] strip', () => {
  it('[1.2.1] removes every tag and the content of scripts', () => {
    expect(htmlTool.strip('<p>Hello <b>world</b></p><script>alert(1)</script>')).toBe(
      'Hello world',
    );
  });

  it('[1.2.2] keeps the allowed tags without their attributes', () => {
    expect(
      htmlTool.strip('<p onclick="x()">Hi <b class="c">there</b></p>', { allowedTags: ['b'] }),
    ).toBe('Hi <b>there</b>');
  });

  it('[1.2.3] keeps the allowed attributes of allowed tags', () => {
    expect(
      htmlTool.strip('<a href="https://leyyo.dev" onclick="x()">go</a>', {
        allowedTags: ['a'],
        allowedAttributes: { a: ['href'] },
      }),
    ).toBe('<a href="https://leyyo.dev">go</a>');
  });

  it('[1.2.4] the answer stays safe HTML', () => {
    expect(htmlTool.strip('Tom & Jerry <i>1 < 2</i>')).toBe('Tom &amp; Jerry 1 &lt; 2');
  });
});
