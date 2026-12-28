// The literals of the package get their FQNs here (the literal files hold only their
// lists): their texts are under these FQNs, and they are `literal` stereotypes.
import { defineLiteral } from '@leyyo/core';
import { DatePartItems } from './date-part.ts';
import { TimeEdgeItems } from './time-edge.ts';
import { TimeUnitItems } from './time-unit.ts';
import { FQN } from './leyyo/namespace.ts';

defineLiteral(DatePartItems, FQN.of('DatePart'));
defineLiteral(TimeEdgeItems, FQN.of('TimeEdge'));
defineLiteral(TimeUnitItems, FQN.of('TimeUnit'));
