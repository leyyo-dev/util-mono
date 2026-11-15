import { describe, test } from 'vitest';
import { strict as assert } from 'node:assert';
import { DeveloperError } from '@leyyo/core';
import { builder, type BuilderChain, type BuilderTuples } from '@leyyo/util-builder';

interface Person {
  name: string;
  age: number;
  married?: boolean;
}

class Auto {
  brand = 'none';
  year = 0;
}

class Bus extends Auto {
  passengers: number;

  constructor(year = 0, passengers = 0) {
    super();
    this.year = year;
    this.passengers = passengers;
  }
}

describe('[1.1] build', () => {
  test('[1.1.1] fills a plain object', () => {
    const person = builder.build<Person>().name('Alex').age(20).married(true).$finalize();
    assert.deepEqual(person, { name: 'Alex', age: 20, married: true });
    assert.equal(Object.getPrototypeOf(person), Object.prototype);
  });

  test('[1.1.2] starts from defaults given as an object or as pairs', () => {
    assert.deepEqual(builder.build<Person>({ age: 50 }).name('Lena').$finalize(), {
      age: 50,
      name: 'Lena',
    });
    const pairs: [keyof Person, Person[keyof Person]][] = [
      ['age', 40],
      ['name', 'Mat'],
    ];
    assert.deepEqual(builder.build<Person>(pairs).married(false).$finalize(), {
      age: 40,
      name: 'Mat',
      married: false,
    });
  });

  test('[1.1.3] does not change the defaults object', () => {
    const defaults = { age: 1 };
    builder.build<Person>(defaults).age(2).$finalize();
    assert.deepEqual(defaults, { age: 1 });
  });

  test('[1.1.4] fills an instance of a class', () => {
    const auto = builder.build(Auto).brand('Toyota').year(2023).$finalize();
    assert.ok(auto instanceof Auto);
    assert.deepEqual(auto, Object.assign(new Auto(), { brand: 'Toyota', year: 2023 }));
    const ford = builder.build(Auto, { brand: 'Ford' }).year(2018).$finalize();
    assert.partialDeepStrictEqual(ford, { brand: 'Ford', year: 2018 });
  });

  test('[1.1.5] passes constructor arguments, or takes a given instance', () => {
    const bus = builder.build(Bus, [2020, 40]).brand('MAN').$finalize();
    assert.ok(bus instanceof Bus);
    assert.partialDeepStrictEqual(bus, { brand: 'MAN', year: 2020, passengers: 40 });
    const given = new Bus(1999, 10);
    assert.equal(builder.build(Bus, given).year(2000).$finalize(), given);
    assert.equal(given.year, 2000);
  });
});

describe('[1.2] controls', () => {
  test('[1.2.1] $setItem sees every setter, $callback the built value', () => {
    const items: [string, unknown][] = [];
    let built: Person | undefined;
    const person = builder
      .build<Person>()
      .$setItem((key, value) => items.push([key, value]))
      .$callback((value) => {
        built = value;
      })
      .name('Ada')
      .age(36)
      .$finalize();
    assert.deepEqual(items, [
      ['name', 'Ada'],
      ['age', 36],
    ]);
    assert.equal(built, person);
  });

  test('[1.2.2] a finalized chain cannot be used again', () => {
    const chain = builder.build<Person>().name('a');
    chain.$finalize();
    assert.throws(() => chain.age(1), DeveloperError);
    assert.throws(() => chain.$finalize(), DeveloperError);
    assert.throws(() => chain.$callback(() => undefined), DeveloperError);
    assert.throws(() => chain.$setItem(() => undefined), DeveloperError);
  });

  test('[1.2.3] the value keeps no controls; a chain is not a thenable', async () => {
    const chain = builder.build<Person>().name('a');
    const value: unknown = await Promise.resolve(chain);
    assert.equal(value, chain);
    const person = chain.$finalize();
    assert.deepEqual(Object.keys(person), ['name']);
    assert.equal(String(Object.getOwnPropertySymbols(chain).length), '0');
  });

  test('[1.2.4] toJSON, toString, valueOf, constructor and __proto__ are not setters', () => {
    const chain = builder.build<Person>().name('a');
    assert.equal(Reflect.get(chain, 'toJSON'), undefined);
    assert.equal(JSON.stringify(chain), '{}');
    assert.equal(Object.prototype.toString.call(chain), '[object Object]');
    for (const key of ['toString', 'valueOf', 'hasOwnProperty']) {
      assert.equal(Reflect.get(chain, key) === Reflect.get(Object.prototype, key), true, key);
    }
    assert.equal((chain as unknown as { constructor: unknown }).constructor, Object);
    const proto = (chain as unknown as { __proto__: unknown }).__proto__;
    assert.equal(proto, Object.prototype);
    const tuples = [['__proto__', { isAdmin: true }]] as unknown as BuilderTuples<Person>;
    const person = builder.build<Person>(tuples).$finalize();
    assert.equal(Object.getPrototypeOf(person), Object.prototype);
    assert.equal((person as unknown as { isAdmin?: boolean }).isAdmin, undefined);
  });
});

describe('[1.3] retrieve', () => {
  test('[1.3.1] finalizes the chain a lambda returns', () => {
    const write = (chain: BuilderChain<Person>): BuilderChain<Person> => chain.name('Bo').age(3);
    assert.deepEqual(builder.retrieve<Person>(write), { name: 'Bo', age: 3 });
    assert.deepEqual(builder.retrieve<Person>(write, { married: true }), {
      married: true,
      name: 'Bo',
      age: 3,
    });
  });

  test('[1.3.2] takes a value the lambda returns as it is', () => {
    const auto = builder.retrieve((chain) => chain.brand('Fiat').$finalize(), Auto, { year: 1990 });
    assert.ok(auto instanceof Auto);
    assert.partialDeepStrictEqual(auto, { brand: 'Fiat', year: 1990 });
  });
});
