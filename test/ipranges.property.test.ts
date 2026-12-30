import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import * as fc from 'fast-check';
import { IpRanges, parsePublishedRanges } from '../src/index.js';

const RUNS = { numRuns: 200 };

const v4 = (n: bigint): string => [24n, 16n, 8n, 0n].map((s) => String(Number((n >> s) & 255n))).join('.');
const v6 = (n: bigint): string =>
  Array.from({ length: 8 }, (_, i) => ((n >> BigInt(112 - 16 * i)) & 0xffffn).toString(16)).join(':');

function bounds(base: bigint, prefix: number, bits: number): { first: bigint; last: bigint } {
  const hostBits = BigInt(bits - prefix);
  const first = (base >> hostBits) << hostBits;
  return { first, last: first | ((1n << hostBits) - 1n) };
}

describe('IpRanges properties', () => {
  it('IPv4 CIDR contains its first and last address and not the neighbours outside', () => {
    fc.assert(
      fc.property(fc.bigInt({ min: 0n, max: 0xffffffffn }), fc.integer({ min: 0, max: 32 }), (base, prefix) => {
        const { first, last } = bounds(base, prefix, 32);
        const ranges = new IpRanges([`${v4(base)}/${prefix}`]);
        assert.ok(ranges.contains(v4(first)));
        assert.ok(ranges.contains(v4(last)));
        if (first > 0n) assert.ok(!ranges.contains(v4(first - 1n)));
        if (last < 0xffffffffn) assert.ok(!ranges.contains(v4(last + 1n)));
      }),
      RUNS,
    );
  });

  it('IPv6 CIDR contains its first and last address and not the neighbours outside', () => {
    fc.assert(
      fc.property(fc.bigInt({ min: 0n, max: (1n << 128n) - 1n }), fc.integer({ min: 0, max: 128 }), (base, prefix) => {
        const { first, last } = bounds(base, prefix, 128);
        const ranges = new IpRanges([`${v6(base)}/${prefix}`]);
        assert.ok(ranges.contains(v6(first)));
        assert.ok(ranges.contains(v6(last)));
        if (first > 0n) assert.ok(!ranges.contains(v6(first - 1n)));
        if (last < (1n << 128n) - 1n) assert.ok(!ranges.contains(v6(last + 1n)));
      }),
      RUNS,
    );
  });

  it('an IPv4 address and its IPv4-mapped IPv6 form always give the same answer', () => {
    fc.assert(
      fc.property(
        fc.array(fc.tuple(fc.bigInt({ min: 0n, max: 0xffffffffn }), fc.integer({ min: 0, max: 32 })), { maxLength: 5 }),
        fc.bigInt({ min: 0n, max: 0xffffffffn }),
        (cidrs, addr) => {
          const ranges = new IpRanges(cidrs.map(([base, prefix]) => `${v4(base)}/${prefix}`));
          const plain = v4(addr);
          assert.equal(ranges.contains(`::ffff:${plain}`), ranges.contains(plain));
          assert.equal(ranges.contains(`::FFFF:${plain}`), ranges.contains(plain));
        },
      ),
      RUNS,
    );
  });

  it('contains never throws for any string', () => {
    const ranges = new IpRanges(['10.0.0.0/8', '2001:db8::/32', '::ffff:203.0.113.9/128']);
    fc.assert(
      fc.property(fc.string(), (ip) => {
        assert.equal(typeof ranges.contains(ip), 'boolean');
      }),
      RUNS,
    );
  });
});

describe('parsePublishedRanges properties', () => {
  it('returns strings or throws the documented error for any JSON body', () => {
    fc.assert(
      fc.property(fc.jsonValue(), (value) => {
        let out: string[];
        try {
          out = parsePublishedRanges(JSON.stringify(value));
        } catch (error) {
          assert.ok(error instanceof Error);
          assert.equal(error.message, 'not a published range list');
          return;
        }
        assert.ok(Array.isArray(out));
        for (const cidr of out) assert.equal(typeof cidr, 'string');
      }),
      RUNS,
    );
  });

  it('handles wrong types for prefixes and entries without throwing anything else', () => {
    const entry = fc.record(
      { ipv4Prefix: fc.jsonValue(), ipv6Prefix: fc.jsonValue() },
      { requiredKeys: [] },
    );
    const body = fc.oneof(
      fc.record({ prefixes: fc.jsonValue() }),
      fc.record({ prefixes: fc.array(fc.oneof(entry, fc.jsonValue()), { maxLength: 8 }) }),
    );
    fc.assert(
      fc.property(body, (doc) => {
        try {
          const out = parsePublishedRanges(JSON.stringify(doc));
          assert.ok(Array.isArray(out));
          for (const cidr of out) assert.equal(typeof cidr, 'string');
        } catch (error) {
          assert.ok(error instanceof Error);
          assert.equal(error.message, 'not a published range list');
        }
      }),
      RUNS,
    );
  });

  it('never throws anything but the documented error for arbitrary text', () => {
    fc.assert(
      fc.property(fc.string(), (body) => {
        try {
          assert.ok(Array.isArray(parsePublishedRanges(body)));
        } catch (error) {
          assert.ok(error instanceof Error);
          assert.equal(error.message, 'not a published range list');
        }
      }),
      RUNS,
    );
  });
});
