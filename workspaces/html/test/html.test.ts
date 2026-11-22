import { describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { htmlTool } from '@leyyo/util-html';

describe('hasTags', () => {
  test('[util-t119] opening, closing and self-closing tags', () => {
    assert.equal(htmlTool.hasTags('a <b>bold</b> word'), true);
    assert.equal(htmlTool.hasTags('line<br/>break'), true);
    assert.equal(htmlTool.hasTags('</div>'), true);
    assert.equal(htmlTool.hasTags('<a href="x">link</a>'), true);
  });

  test('[util-t120] texts without tags', () => {
    assert.equal(htmlTool.hasTags('1 < 2 and 3 > 2'), false);
    assert.equal(htmlTool.hasTags('<!-- a comment -->'), false);
    assert.equal(htmlTool.hasTags('plain text'), false);
  });
});

describe('strip', () => {
  test('[util-t121] removes every tag and the content of scripts', () => {
    assert.equal(
      htmlTool.strip('<p>Hello <b>world</b></p><script>alert(1)</script>'),
      'Hello world',
    );
  });

  test('[util-t122] keeps the allowed tags without their attributes', () => {
    assert.equal(
      htmlTool.strip('<p onclick="x()">Hi <b class="c">there</b></p>', { allowedTags: ['b'] }),
      'Hi <b>there</b>',
    );
  });

  test('[util-t123] keeps the allowed attributes of allowed tags', () => {
    assert.equal(
      htmlTool.strip('<a href="https://leyyo.dev" onclick="x()">go</a>', {
        allowedTags: ['a'],
        allowedAttributes: { a: ['href'] },
      }),
      '<a href="https://leyyo.dev">go</a>',
    );
  });

  test('[util-t124] the answer stays safe HTML', () => {
    assert.equal(htmlTool.strip('Tom & Jerry <i>1 < 2</i>'), 'Tom &amp; Jerry 1 &lt; 2');
  });
});
