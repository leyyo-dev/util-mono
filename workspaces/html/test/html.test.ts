import { describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { htmlTool } from '@leyyo/util-html';

describe('[1.1] hasTags', () => {
  test('[1.1.1] opening, closing and self-closing tags', () => {
    assert.equal(htmlTool.hasTags('a <b>bold</b> word'), true);
    assert.equal(htmlTool.hasTags('line<br/>break'), true);
    assert.equal(htmlTool.hasTags('</div>'), true);
    assert.equal(htmlTool.hasTags('<a href="x">link</a>'), true);
  });

  test('[1.1.2] texts without tags', () => {
    assert.equal(htmlTool.hasTags('1 < 2 and 3 > 2'), false);
    assert.equal(htmlTool.hasTags('<!-- a comment -->'), false);
    assert.equal(htmlTool.hasTags('plain text'), false);
  });
});

describe('[1.2] strip', () => {
  test('[1.2.1] removes every tag and the content of scripts', () => {
    assert.equal(
      htmlTool.strip('<p>Hello <b>world</b></p><script>alert(1)</script>'),
      'Hello world',
    );
  });

  test('[1.2.2] keeps the allowed tags without their attributes', () => {
    assert.equal(
      htmlTool.strip('<p onclick="x()">Hi <b class="c">there</b></p>', { allowedTags: ['b'] }),
      'Hi <b>there</b>',
    );
  });

  test('[1.2.3] keeps the allowed attributes of allowed tags', () => {
    assert.equal(
      htmlTool.strip('<a href="https://leyyo.dev" onclick="x()">go</a>', {
        allowedTags: ['a'],
        allowedAttributes: { a: ['href'] },
      }),
      '<a href="https://leyyo.dev">go</a>',
    );
  });

  test('[1.2.4] the answer stays safe HTML', () => {
    assert.equal(htmlTool.strip('Tom & Jerry <i>1 < 2</i>'), 'Tom &amp; Jerry 1 &lt; 2');
  });
});
