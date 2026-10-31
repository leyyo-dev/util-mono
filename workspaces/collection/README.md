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

🟦 typescript

🟥 x-be-component
🟥 x-mr-child

# @leyyo/util-collection

Arrays and objects, on `es-toolkit`: set operations, sorting, deep equality, paths and sorted
keys. Answers are new arrays and objects; inputs are never changed.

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

@ItemKey('id') // or a function: @ItemKey((p: Product) => p.sku)
@ItemOrder('name') // or a compare function: @ItemOrder((a: Product, b: Product) => ...)
class Product {
  constructor(
    readonly id: number,
    readonly name: string,
  ) {}
}

collection.unique(products); // one product per id
collection.difference(cart, removed); // compared by id
collection.sort(products); // by name
collection.isEqual({ item: a }, { item: b }); // true when a and b have the same id
```

Both decorators are defined through the registry of `@leyyo/core`; subclasses inherit them, or
override them with their own. A key or an order that is neither a property name nor a function is
a `DeveloperError` (`leyyo.util.collection.invalid-item-key`, `...invalid-item-order`).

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
