// The literals of the package get their FQNs here (the literal files hold only their
// lists): their texts are under these FQNs, and they are `literal` stereotypes.
import { defineLiteral } from '@leyyo/core';
import { DatePartItems } from './date-part.ts';
import { TimeEdgeItems } from './time-edge.ts';
import { TimeUnitItems } from './time-unit.ts';

defineLiteral(DatePartItems, 'leyyo.util.date.DatePart');
defineLiteral(TimeEdgeItems, 'leyyo.util.date.TimeEdge');
defineLiteral(TimeUnitItems, 'leyyo.util.date.TimeUnit');
