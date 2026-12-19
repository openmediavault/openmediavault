/**
 * This file is part of OpenMediaVault.
 *
 * @license   https://www.gnu.org/licenses/gpl.html GPL Version 3
 * @author    Volker Theile <volker.theile@openmediavault.org>
 * @copyright Copyright (c) 2009-2026 Volker Theile
 *
 * OpenMediaVault is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * any later version.
 *
 * OpenMediaVault is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU General Public License for more details.
 */
import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import * as _ from 'lodash';
import { EMPTY, Observable, of } from 'rxjs';
import { map } from 'rxjs/operators';

import { formatDeep } from '~/app/functions.helper';
import { Constraint } from '~/app/shared/models/constraint.type';
import { DataStore } from '~/app/shared/models/data-store.type';
import { Sorter } from '~/app/shared/models/sorter.type';
import { ConstraintService } from '~/app/shared/services/constraint.service';
import { LocaleService } from '~/app/shared/services/locale.service';
import { RpcService } from '~/app/shared/services/rpc.service';

export type DataStoreResponse = {
  data: Array<any>;
  total: number;
};

@Injectable({
  providedIn: 'root'
})
export class DataStoreService {
  constructor(
    private http: HttpClient,
    private rpcService: RpcService
  ) {}

  /**
   * Load the data. If a proxy is defined, then the RPC is called and the
   * response is stored in the 'data' property.
   *
   * @param store The store to be used.
   */
  load(store: DataStore): Observable<DataStoreResponse> {
    if (_.isPlainObject(store.proxy) && _.has(store.proxy, 'get')) {
      return this.rpcService[store.proxy.get.task ? 'requestTask' : 'request'](
        store.proxy.service,
        store.proxy.get.method,
        store.proxy.get.params
      ).pipe(
        map((res: any) => {
          let total: number;
          if (_.isPlainObject(res) && _.has(res, 'data') && _.has(res, 'total')) {
            res = res as DataStoreResponse;
            store.data = res.data;
            total = res.total;
          } else {
            store.data = res;
            total = _.size(res);
          }
          this.onLoad(store);
          return {
            data: store.data,
            total
          };
        })
      );
    } else if (_.isString(store.url)) {
      return this.http.get(store.url).pipe(
        map((res: Record<any, any>) => {
          store.data = res;
          this.onLoad(store);
          return {
            data: store.data,
            total: _.size(store.data)
          };
        })
      );
    } else {
      this.onLoad(store);
      return of({
        data: store.data,
        total: _.size(store.data)
      });
    }
  }

  /**
   * Save the data. If a proxy is defined, then the RPC is called,
   * otherwise nothing is done.
   *
   * @param store The store to be used.
   */
  save(store: DataStore): Observable<any> {
    if (_.isPlainObject(store.proxy) && _.has(store.proxy, 'post')) {
      // Make a deep copy of the data to do not modify due the
      // following operations.
      const data = _.cloneDeep(store.data);
      // Modify every object in the array and pick only the specified
      // properties.
      if (_.isArray(store.proxy.post.filter)) {
        const filterConfig = store.proxy.post.filter;
        _.forEach(data, (item, index) => {
          switch (filterConfig.mode) {
            case 'pick':
              data[index] = _.pick(item, filterConfig.props);
              break;
            case 'omit':
              data[index] = _.omit(item, filterConfig.props);
              break;
          }
        });
      }
      return this.rpcService[store.proxy.post.task ? 'requestTask' : 'request'](
        store.proxy.service,
        store.proxy.post.method,
        data
      );
    } else {
      return EMPTY;
    }
  }

  private onLoad(store: DataStore) {
    // We need to create a new array, otherwise Angular won't
    // detect changes if we modify the original one only.
    let data = [];
    if (_.isUndefined(store.fields) || !_.isArray(store.fields)) {
      store.fields = ['key', 'value'];
    }
    if (_.isPlainObject(store.data)) {
      // Convert simple objects to an array.
      _.forEach(store.data, (value, key) => {
        const newItem = {};
        _.set(newItem, store.fields[0], key);
        _.set(newItem, store.fields[1], value);
        data.push(newItem);
      });
    } else {
      // Iterate over all items and convert/onLoad them from
      // string or array to an object with the specified fields.
      _.forEach(store.data, (item) => {
        let newItem = item;
        if (!_.isPlainObject(item)) {
          newItem = {};
          if (_.isArray(item)) {
            _.forEach(store.fields, (name, index) => {
              const value = _.get(item, index, undefined);
              _.set(newItem, name, value);
            });
          } else {
            _.forEach(store.fields, (name) => {
              _.set(newItem, name, item);
            });
          }
        }
        data.push(newItem);
      });
    }
    // Assign additional sources?
    if (_.isArray(data) && _.isPlainObject(store.assign)) {
      const key = store.assign.key;
      const sources = store.assign.sources;
      _.forEach(data, (item) => {
        const value = _.get(item, key);
        if (_.has(sources, value)) {
          const source = _.get(sources, value);
          _.merge(item, source);
        }
      });
    }
    // Transform data?
    if (_.isPlainObject(store.transform)) {
      _.forEach(data, (item) => {
        const tmp = formatDeep(store.transform, item);
        _.merge(item, tmp);
      });
    }
    // Filter data?
    if (_.isArray(store.filters)) {
      _.forEach(store.filters, (filter: Constraint) => {
        data = ConstraintService.filter(data, filter);
      });
    }
    // Make sure the data is unique.
    if (_.isString(store.uniqBy)) {
      data = _.uniqBy(data, store.uniqBy);
    }
    // Sort data?
    if (_.isArray(store.sorters)) {
      const collator = LocaleService.getCollator();
      // Same order as `_.orderBy`: values < null < undefined < NaN.
      const rank = (v: any): number => (v === undefined ? 2 : v === null ? 1 : v !== v ? 3 : 0);
      const compare = (x: any, y: any): number => {
        if (_.isString(x) && _.isString(y)) {
          return collator.compare(x, y);
        }
        const rx = rank(x);
        const ry = rank(y);
        if (rx !== ry) {
          return rx < ry ? -1 : 1;
        }
        return rx === 0 ? (x > y ? 1 : x < y ? -1 : 0) : 0;
      };
      data = [...data].sort((a, b) => {
        for (const sorter of store.sorters as Array<Sorter>) {
          const res = compare(_.get(a, sorter.prop), _.get(b, sorter.prop));
          if (res !== 0) {
            return sorter.dir === 'desc' ? -res : res;
          }
        }
        return 0;
      });
    }
    // Map data using item templates?
    // This is executed last so that all previous transformations
    // (transform, filters, etc.) can be applied to the RPC data first.
    if (_.isArray(store.itemTemplates)) {
      const mappedData = [];
      _.forEach(store.itemTemplates, (template) => {
        const item = formatDeep(template, store.data);
        mappedData.push(item);
      });
      data = mappedData;
    }
    store.data = data;
  }
}
