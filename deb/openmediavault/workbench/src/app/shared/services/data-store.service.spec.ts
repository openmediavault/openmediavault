import { TestBed } from '@angular/core/testing';
import * as _ from 'lodash';
import { firstValueFrom, of } from 'rxjs';

import { DataStore } from '~/app/shared/models/data-store.type';
import { DataStoreService } from '~/app/shared/services/data-store.service';
import { RpcService } from '~/app/shared/services/rpc.service';
import { TestingModule } from '~/app/testing.module';

describe('DataStoreService', () => {
  let service: DataStoreService;
  let rpcService: RpcService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [TestingModule]
    });
    service = TestBed.inject(DataStoreService);
    rpcService = TestBed.inject(RpcService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should load inline data (1)', async () => {
    const store: DataStore = {
      data: ['foo', 'bar'],
      fields: ['a', 'b']
    };
    const res = await firstValueFrom(service.load(store));
    expect(res.data).toEqual([
      { a: 'foo', b: 'foo' },
      { a: 'bar', b: 'bar' }
    ]);
    expect(_.has(res, 'data')).toBeTruthy();
    expect(_.has(res, 'total')).toBeTruthy();
    expect(res.total).toEqual(2);
  });

  it('should load inline data (2)', async () => {
    const store: DataStore = {
      data: [
        ['password', 'Password'],
        ['pubkey', 'Public key']
      ],
      fields: ['a', 'b']
    };
    await firstValueFrom(service.load(store));
    expect(store.data).toEqual([
      { a: 'password', b: 'Password' },
      { a: 'pubkey', b: 'Public key' }
    ]);
  });

  it('should load inline data (3)', async () => {
    const store: DataStore = {
      data: [
        [2, 3, 4],
        [7, 8]
      ],
      fields: ['a', 'b', 'c']
    };
    await firstValueFrom(service.load(store));
    expect(store.data).toEqual([
      { a: 2, b: 3, c: 4 },
      { a: 7, b: 8, c: undefined }
    ]);
  });

  it('should load inline data (4)', async () => {
    const store: DataStore = {
      data: [
        { a: 'bar', b: 'bar' },
        { a: 'foo', b: 'foo' }
      ]
    };
    await firstValueFrom(service.load(store));
    expect(store.data).toEqual([
      { a: 'bar', b: 'bar' },
      { a: 'foo', b: 'foo' }
    ]);
  });

  it('should load inline data (5)', async () => {
    const store: DataStore = {
      data: { a: 'aaa', b: 'bbb', c: 'ccc', d: 1 },
      fields: ['x', 'y']
    };
    await firstValueFrom(service.load(store));
    expect(store.data).toEqual([
      { x: 'a', y: 'aaa' },
      { x: 'b', y: 'bbb' },
      { x: 'c', y: 'ccc' },
      { x: 'd', y: 1 }
    ]);
  });

  it('should load inline data (6)', async () => {
    const store: DataStore = {
      data: { a: 'aaa', b: 'bbb', c: 'ccc', d: 1 }
    };
    await firstValueFrom(service.load(store));
    expect(store.data).toEqual([
      { key: 'a', value: 'aaa' },
      { key: 'b', value: 'bbb' },
      { key: 'c', value: 'ccc' },
      { key: 'd', value: 1 }
    ]);
  });

  it('should load inline data (7)', async () => {
    const store: DataStore = {
      data: [{ foo: 'a1' }, { foo: 'a2' }, { foo: 'a2' }, { foo: 'a3' }],
      uniqBy: 'foo'
    };
    await firstValueFrom(service.load(store));
    expect(store.data).toEqual([{ foo: 'a1' }, { foo: 'a2' }, { foo: 'a3' }]);
    expect(store.data.length).toEqual(3);
  });

  it('should load inline data (8)', async () => {
    const store: DataStore = {
      data: ['foo', 'bar']
    };
    const res = await firstValueFrom(service.load(store));
    expect(store.fields).toEqual(['key', 'value']);
    expect(store.data).toEqual([
      { key: 'foo', value: 'foo' },
      { key: 'bar', value: 'bar' }
    ]);
    expect(_.has(res, 'data')).toBeTruthy();
    expect(_.has(res, 'total')).toBeTruthy();
  });

  it('should sort data using the collator', async () => {
    const store: DataStore = {
      data: [{ n: 'disk10' }, { n: 'Zebra' }, { n: 'disk2' }, { n: 'apple' }, { n: 'Äpfel' }],
      sorters: [{ dir: 'asc', prop: 'n' }]
    };
    await firstValueFrom(service.load(store));
    expect(_.map(store.data, 'n')).toEqual(['Äpfel', 'apple', 'disk2', 'disk10', 'Zebra']);
  });

  it('should sort data like lodash for non-strings', async () => {
    const store: DataStore = {
      data: [{ n: 3 }, { n: null }, { n: 1 }, {}, { n: NaN }, { n: 2 }],
      sorters: [{ dir: 'asc', prop: 'n' }]
    };
    await firstValueFrom(service.load(store));
    expect(_.map(store.data, 'n')).toEqual([1, 2, 3, null, undefined, NaN]);
  });

  it('should sort data by multiple fields and directions', async () => {
    const store: DataStore = {
      data: [
        { a: 'x', b: 1 },
        { a: 'y', b: 1 },
        { a: 'x', b: 2 },
        { a: 'y', b: 2 }
      ],
      sorters: [
        { dir: 'desc', prop: 'a' },
        { dir: 'asc', prop: 'b' }
      ]
    };
    await firstValueFrom(service.load(store));
    expect(store.data).toEqual([
      { a: 'y', b: 1 },
      { a: 'y', b: 2 },
      { a: 'x', b: 1 },
      { a: 'x', b: 2 }
    ]);
  });

  it('should sort dates stably', async () => {
    const store: DataStore = {
      data: [
        { d: new Date(5), i: 0 },
        { d: new Date(1), i: 1 },
        { d: new Date(5), i: 2 }
      ],
      sorters: [{ dir: 'asc', prop: 'd' }]
    };
    await firstValueFrom(service.load(store));
    expect(_.map(store.data, 'i')).toEqual([1, 0, 2]);
  });

  it('should assign additional sources', async () => {
    const store: DataStore = {
      data: ['poweroff', 'hybrid', 'suspendhybrid'],
      fields: ['key', 'value'],
      assign: {
        key: 'key',
        sources: {
          poweroff: { value: 'Poweroff' },
          suspendhybrid: { value: 'Hybrid sleep' },
          hybrid: { text: 'foo bar baz' }
        }
      }
    };
    await firstValueFrom(service.load(store));
    expect(store.data).toEqual([
      { key: 'poweroff', value: 'Poweroff' },
      { key: 'hybrid', text: 'foo bar baz', value: 'hybrid' },
      { key: 'suspendhybrid', value: 'Hybrid sleep' }
    ]);
  });

  it('should map RPC response using itemTemplates', async () => {
    vi.spyOn(rpcService, 'request').mockReturnValue(
      of({
        batteryPercentage: 85,
        chargingState: 'Charging',
        timeRemaining: 120
      })
    );

    const store: DataStore = {
      proxy: {
        service: 'Battery',
        get: {
          method: 'getStatus'
        }
      },
      itemTemplates: [
        { title: 'Battery Percentage', value: '{{ batteryPercentage }}%' },
        { title: 'Charging State', value: '{{ chargingState }}' },
        { title: 'Time Remaining', value: '{{ timeRemaining }} min' }
      ]
    };
    await firstValueFrom(service.load(store));
    expect(store.data).toEqual([
      { title: 'Battery Percentage', value: '85%' },
      { title: 'Charging State', value: 'Charging' },
      { title: 'Time Remaining', value: '120 min' }
    ]);
  });

  it('should map RPC array response using itemTemplates', async () => {
    vi.spyOn(rpcService, 'request').mockReturnValue(
      of({
        values: [10, 20, 30],
        unit: 'GB'
      })
    );

    const store: DataStore = {
      proxy: {
        service: 'Storage',
        get: {
          method: 'getValues'
        }
      },
      itemTemplates: [
        { label: 'Value 1', text: '{{ values[0] }} {{ unit }}' },
        { label: 'Value 2', text: '{{ values[1] }} {{ unit }}' },
        { label: 'Value 3', text: '{{ values[2] }} {{ unit }}' }
      ]
    };
    await firstValueFrom(service.load(store));
    expect(store.data).toEqual([
      { label: 'Value 1', text: '10 GB' },
      { label: 'Value 2', text: '20 GB' },
      { label: 'Value 3', text: '30 GB' }
    ]);
  });
});
