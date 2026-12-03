<!-- prettier-ignore-start -->
<!-- banner:start -->
```text
             ░██   ░██░██
             ░██      ░██
░██    ░██░████████░██░██
░██    ░██   ░██   ░██░██
░██    ░██   ░██   ░██░██
░██   ░███   ░██   ░██░██
 ░█████░██    ░████░██░██

                    ░██░██                      ░██   ░██
                    ░██░██                      ░██
 ░███████  ░███████ ░██░██ ░███████  ░███████░████████░██ ░███████ ░████████
░██    ░██░██    ░██░██░██░██    ░██░██    ░██  ░██   ░██░██    ░██░██    ░██
░██       ░██    ░██░██░██░█████████░██         ░██   ░██░██    ░██░██    ░██
░██    ░██░██    ░██░██░██░██       ░██    ░██  ░██   ░██░██    ░██░██    ░██
 ░███████  ░███████ ░██░██ ░███████  ░███████    ░████░██ ░███████ ░██    ░██
```
<!-- banner:end -->
<!-- prettier-ignore-end -->

🟩 leyyo
🟩 collection
🟩 array
🟩 object
🟩 stable

🟦 typescript

🟥 x-be-component
🟥 x-mr-child

Stability: stable — follows semantic versioning from 1.0.

# @leyyo/util-collection

Arrays and objects, on `es-toolkit`: set operations, sorting, deep equality, paths and sorted
keys. Answers are new arrays and objects; inputs are never changed (util-t198).

```ts
import { collection } from '@leyyo/util-collection';

collection.unique(orders, (o) => o.id);
collection.intersection(selected, allowed);
collection.orderByKeys(records, ids); // records loaded by ids, back in the order of the ids
collection.isEqual({ a: [1, { b: 2 }] }, { a: [1, { b: 2 }] }); // true
collection.get(payload, 'items[0].price');
collection.sortKeys({ b: 1, a: { d: 1, c: 2 } }); // { a: { c: 2, d: 1 }, b: 1 }
```

## Item keys and order

Methods that compare items take an optional `by`. Without it, an instance of a class with
`@ItemKey` is compared by its key, any other item by itself (`SameValueZero`). `sort` takes an
optional `compare`; without it, instances of a class with `@ItemOrder` follow it, and numbers,
bigints, texts and dates their natural order (`undefined` last).

```ts
import { collection, ItemKey, ItemOrder } from '@leyyo/util-collection';

@ItemKey('id') // or a function: @ItemKey((p: Bike) => p.sku)
@ItemOrder('name') // or a compare function: @ItemOrder((a: Bike, b: Bike) => ...)
class Bike {
  constructor(
    readonly id: number,
    readonly name: string,
  ) {}
}

collection.unique(bikes); // one bike per id
collection.difference(cart, removed); // compared by id
collection.sort(bikes); // by name
collection.isEqual({ item: a }, { item: b }); // true when a and b have the same id
```

Both decorators are defined through the registry of `@leyyo/core`; subclasses inherit them, or
override them with their own. Two items of different classes of one tree (a class and its
subclass, or two subclasses) sort by the `@ItemOrder` of their nearest common class, so a mixed
list keeps one order; a subclass's own `@ItemOrder` holds among its own instances. A key that is
neither a property name nor a function, or an order that is neither a property name nor a compare
function of two items, is a `DeveloperError` (`leyyo.util.collection.invalid-item-key`,
`...invalid-item-order`).

## Deep comparison

`isEqual` compares plain objects, arrays, maps, sets, dates, typed arrays and class instances
field by field, as es-toolkit does. Its options change that:

```ts
collection.isEqual(5, 5n, { shouldMatchBigint: true }); // true
collection.isEqual(new User(1), new User(1), { shouldCompareInstancesByReference: true }); // false
collection.isEqual(a, b, { compare: (x, y) => (isLegacy(x) ? x.id === y.id : undefined) });
```

- `shouldMatchBigint`: a number and a bigint of the same value are equal.
- `shouldCompareInstancesByReference`: objects other than plain objects, arrays, dates, regular
  expressions, maps and sets (class instances, boxed primitives, typed arrays, ...) are equal only
  when they are the same object. Instances of a class with `@ItemKey` are compared by their key either way.
- `compare`: decides two values first, nested ones too; `undefined` leaves them to the rules. A
  value and itself are always equal; `compare` is not asked about them (util-t72, util-t199).

`deepKey(options)` makes any method that takes `by` compare deeply, with the same rules as
`isEqual` (without `compare`): `collection.unique(items, collection.deepKey())` drops a second
`{ a: 1 }`. It writes each item as a text, so a call stays one pass.

## Order

`sort(items)` orders instances of a class with `@ItemOrder` by it, and other values naturally:
numbers and bigints first, then texts, dates, booleans and any other value, then `NaN` and invalid
dates, `undefined` last;
values of one kind by their value. Texts go by code point (`B` before `a`) unless a collator is
given: `collection.sort(names, { collator: new Intl.Collator('tr') })`. `@ItemOrder('name')`
follows the collator too. Any other order is a compare function: `collection.sort(items, fn)`.

## Methods

| Method                             | What it gives                                           |
| ---------------------------------- | ------------------------------------------------------- |
| `unique(items, by?)`               | the items without repeats; the first of each key stays  |
| `isDuplicated(items, by?)`         | whether a key repeats                                   |
| `intersection(first, second, by?)` | the items of `first` whose key is also in `second`      |
| `difference(first, second, by?)`   | the items of `first` whose key is not in `second`       |
| `union(lists, by?)`                | the items of all lists without repeats                  |
| `includesAny(items, seeds, by?)`   | whether `items` holds at least one of `seeds`           |
| `includesEvery(items, seeds, by?)` | whether `items` holds every one of `seeds`              |
| `sort(items, compare?)`            | the items in order                                      |
| `orderByKeys(items, keys, by?)`    | the items in the order of `keys`; the others follow     |
| `toMap(items, by?)`                | a `Map` of the items by their key                       |
| `shuffle(items)`                   | the items in a random order                             |
| `isEqual(first, second)`           | deep equality; keyed instances by their key             |
| `get(value, path)`                 | the value at `'a.b[0].c'` or `['a', 'b', 0, 'c']`       |
| `sortKeys(value, { isDeep })`      | plain objects with their keys in order; deep by default |

For what JavaScript already does, use it: `items.at(0)`, `items.at(-1)`, `items.slice(0, max)`,
`Object.groupBy(items, fn)`.

## Install

```bash
npm install @leyyo/core @leyyo/util-collection
```

`@leyyo/core` is a peer dependency, so the process holds one copy of it.
