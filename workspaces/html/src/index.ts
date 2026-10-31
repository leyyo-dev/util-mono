import { packageGuard } from '@leyyo/core';

packageGuard.register('@leyyo/util-html');

export { htmlTool } from './html.tool.ts';
export type { HtmlStripOptions, HtmlTool } from './types.ts';
