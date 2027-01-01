/**
 * This file is part of OpenMediaVault.
 *
 * @license   https://www.gnu.org/licenses/gpl.html GPL Version 3
 * @author    Volker Theile <volker.theile@openmediavault.org>
 * @copyright Copyright (c) 2009-2027 Volker Theile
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
import { ChangeDetectionStrategy, Component, Input, OnInit } from '@angular/core';
import * as _ from 'lodash';

import { DashboardWidgetConfig } from '~/app/core/components/dashboard/models/dashboard-widget-config.model';
import { DatatableData } from '~/app/shared/models/datatable-data.type';
import { DataStoreResponse } from '~/app/shared/services/data-store.service';

@Component({
  selector: 'omv-dashboard-widget-datatable',
  templateUrl: './dashboard-widget-datatable.component.html',
  styleUrls: ['./dashboard-widget-datatable.component.scss'],
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false
})
export class DashboardWidgetDatatableComponent implements OnInit {
  @Input()
  config: DashboardWidgetConfig;

  public rows: DatatableData[] = [];

  ngOnInit(): void {
    this.sanitizeConfig();
  }

  public dataChanged(data: DataStoreResponse): void {
    this.rows = data.data;
  }

  protected sanitizeConfig() {
    _.defaultsDeep(this.config, {
      reloadPeriod: 10000,
      dataSource: {
        kind: 'datastore',
        data: []
      },
      datatable: {
        columnMode: 'flex',
        hasHeader: true,
        hasFooter: false,
        columns: [],
        sorters: [],
        sortType: 'single'
      }
    });
  }
}
