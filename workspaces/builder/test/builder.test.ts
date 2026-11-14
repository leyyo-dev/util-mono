import { describe, expect, it } from 'vitest';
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
  it('[1.1.1] fills a plain object', () => {
    const person = builder.build<Person>().name('Alex').age(20).married(true).$finalize();
    expect(person).toEqual({ name: 'Alex', age: 20, married: true });
    expect(Object.getPrototypeOf(person)).toBe(Object.prototype);
  });

  it('[1.1.2] starts from defaults given as an object or as pairs', () => {
    expect(builder.build<Person>({ age: 50 }).name('Lena').$finalize()).toEqual({
      age: 50,
      name: 'Lena',
    });
    const pairs: [keyof Person, Person[keyof Person]][] = [
      ['age', 40],
      ['name', 'Mat'],
    ];
    expect(builder.build<Person>(pairs).married(false).$finalize()).toEqual({
      age: 40,
      name: 'Mat',
      married: false,
    });
  });

  it('[1.1.3] does not change the defaults object', () => {
    const defaults = { age: 1 };
    builder.build<Person>(defaults).age(2).$finalize();
    expect(defaults).toEqual({ age: 1 });
  });

  it('[1.1.4] fills an instance of a class', () => {
    const auto = builder.build(Auto).brand('Toyota').year(2023).$finalize();
    expect(auto).toBeInstanceOf(Auto);
    expect(auto).toEqual(Object.assign(new Auto(), { brand: 'Toyota', year: 2023 }));
    const ford = builder.build(Auto, { brand: 'Ford' }).year(2018).$finalize();
    expect(ford).toMatchObject({ brand: 'Ford', year: 2018 });
  });

  it('[1.1.5] passes constructor arguments, or takes a given instance', () => {
    const bus = builder.build(Bus, [2020, 40]).brand('MAN').$finalize();
    expect(bus).toBeInstanceOf(Bus);
    expect(bus).toMatchObject({ brand: 'MAN', year: 2020, passengers: 40 });
    const given = new Bus(1999, 10);
    expect(builder.build(Bus, given).year(2000).$finalize()).toBe(given);
    expect(given.year).toBe(2000);
  });
});

describe('[1.2] controls', () => {
  it('[1.2.1] $setItem sees every setter, $callback the built value', () => {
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
    expect(items).toEqual([
      ['name', 'Ada'],
      ['age', 36],
    ]);
    expect(built).toBe(person);
  });

  it('[1.2.2] a finalized chain cannot be used again', () => {
    const chain = builder.build<Person>().name('a');
    chain.$finalize();
    expect(() => chain.age(1)).toThrow(DeveloperError);
    expect(() => chain.$finalize()).toThrow(DeveloperError);
    expect(() => chain.$callback(() => undefined)).toThrow(DeveloperError);
    expect(() => chain.$setItem(() => undefined)).toThrow(DeveloperError);
  });

  it('[1.2.3] the value keeps no controls; a chain is not a thenable', async () => {
    const chain = builder.build<Person>().name('a');
    const value: unknown = await Promise.resolve(chain);
    expect(value).toBe(chain);
    const person = chain.$finalize();
    expect(Object.keys(person)).toEqual(['name']);
    expect(String(Object.getOwnPropertySymbols(chain).length)).toBe('0');
  });

  it('[1.2.4] toJSON, toString, valueOf, constructor and __proto__ are not setters', () => {
    const chain = builder.build<Person>().name('a');
    expect(Reflect.get(chain, 'toJSON')).toBeUndefined();
    expect(JSON.stringify(chain)).toBe('{}');
    expect(Object.prototype.toString.call(chain)).toBe('[object Object]');
    for (const key of ['toString', 'valueOf', 'hasOwnProperty']) {
      expect(Reflect.get(chain, key) === Reflect.get(Object.prototype, key), key).toBe(true);
    }
    expect((chain as unknown as { constructor: unknown }).constructor).toBe(Object);
    const proto = (chain as unknown as { __proto__: unknown }).__proto__;
    expect(proto).toBe(Object.prototype);
    const tuples = [['__proto__', { isAdmin: true }]] as unknown as BuilderTuples<Person>;
    const person = builder.build<Person>(tuples).$finalize();
    expect(Object.getPrototypeOf(person)).toBe(Object.prototype);
    expect((person as unknown as { isAdmin?: boolean }).isAdmin).toBeUndefined();
  });
});

describe('[1.3] retrieve', () => {
  it('[1.3.1] finalizes the chain a lambda returns', () => {
    const write = (chain: BuilderChain<Person>): BuilderChain<Person> => chain.name('Bo').age(3);
    expect(builder.retrieve<Person>(write)).toEqual({ name: 'Bo', age: 3 });
    expect(builder.retrieve<Person>(write, { married: true })).toEqual({
      married: true,
      name: 'Bo',
      age: 3,
    });
  });

  it('[1.3.2] takes a value the lambda returns as it is', () => {
    const auto = builder.retrieve((chain) => chain.brand('Fiat').$finalize(), Auto, { year: 1990 });
    expect(auto).toBeInstanceOf(Auto);
    expect(auto).toMatchObject({ brand: 'Fiat', year: 1990 });
  });
});
