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
import { DataStore } from '~/app/shared/models/data-store.type';
import { DatatableColumn } from '~/app/shared/models/datatable-column.type';
import { Permissions } from '~/app/shared/models/permissions.model';
import { Sorter } from '~/app/shared/models/sorter.type';

export type RequestDataSource = {
  kind: 'request';
  // The name of the RPC service.
  service: string;
  method: string;
  params?: Record<string, any>;
  // Set `true` if the RPC is a long-running background task.
  task?: boolean;
  // Transform the data, see `DataStore.transform`.
  transform?: Record<string, string>;
};

export type ServiceDataSource = {
  kind: 'service';
  // `system-information`: The data of the RPC `System.getInformation`.
  // Errors are not passed on, the widget keeps showing the last data.
  name: 'system-information';
  // Transform the data, see `DataStore.transform`.
  transform?: Record<string, string>;
};

export type DataStoreDataSource = { kind: 'datastore' } & DataStore;

export type NoneDataSource = { kind: 'none' };

// Where a widget gets its data from. Which kind to use:
// - `request`: One RPC that returns the data of this widget. The widget
//   polls it itself every `reloadPeriod` milliseconds.
// - `service`: Data that a service of the UI already polls and shares. Use
//   this to not request the same RPC once per widget. `reloadPeriod` is
//   ignored. It depends on the service whether errors are passed on to the
//   widget.
// - `datastore`: A list of items, e.g. of a `grid` or a `datatable`, or the
//   entities of a `livechart`. See `DataStore`.
// - `none`: The widget loads no data, it is only refreshed every
//   `reloadPeriod` milliseconds, e.g. `rrd`.
export type DashboardWidgetDataSource =
  RequestDataSource | ServiceDataSource | DataStoreDataSource | NoneDataSource;

export type ChartDataConfig = {
  label: string;
  prop: string;
  labelColor?: string; // In hexadecimal format.
  backgroundColor: string; // In hexadecimal format.
};

export type LiveChartSeriesConfig = {
  // The path of the value in the data, e.g. `cpuUtilization` or `stats.rx_bytes`.
  prop: string;
  label: string;
  // - value: Use the value as it is (default).
  // - counter: The rate per second of a counter, computed from the difference
  //   between two readings.
  // - ratio: The difference of `prop` divided by the difference of the counter
  //   `per`.
  kind?: 'value' | 'counter' | 'ratio';
  // The path of the denominator counter. Required for `ratio`.
  per?: string;
  // Multiplies the value, e.g. 100 to show a ratio as percent. Defaults to 1.
  scale?: number;
  // Defaults to `above`. `below` draws the series below the zero line.
  plot?: 'above' | 'below';
  // The line style. Defaults to solid, dashed, dotted in series order.
  style?: 'solid' | 'dashed' | 'dotted';
  // The template to render the current value, e.g. `{{ value | tofixed(0) }} %`.
  // Defaults to the ticks value template.
  value?: string;
  // The template to render a line below the current value, applied to the
  // data of the shown entity, e.g. `{{ memAvailable | binaryunit }} available`.
  // HTML is allowed.
  text?: string;
  // The line color in hexadecimal format.
  color?: string;
};

export type LiveChartConfig = {
  // A `request` or `service` data source returns a single entity, a
  // `datastore` a list of them. The name of the field that identifies an
  // entity of the list.
  keyProp?: string;
  // The template to render the subtitle, applied to the shown entity,
  // e.g. `"<strong>{{ devicename }}</strong>\n{{ address }}"`. HTML is
  // allowed and line breaks are kept.
  subTitle?: string;
  series: Array<LiveChartSeriesConfig>;
  chart?: {
    // The time span shown in seconds. Defaults to 300.
    window?: number;
    min?: number;
    max?: number;
    // The height of the chart, e.g. `150px`. Defaults to `150px`.
    height?: string;
    ticks?: {
      // The template to render the axis, tooltip and readout values, e.g. `{{ value | binaryunit }}/s`.
      value?: string;
    };
  };
  selection?: {
    // Defaults to `auto`: Show the entity with the highest values.
    mode?: 'auto' | 'fixed';
    // The entity to show if `mode` is `fixed`.
    key?: string;
    // The time span in seconds that is rated to select an entity. Defaults to 300.
    window?: number;
    // The factor by which another entity must exceed the shown one
    // before it replaces it. Defaults to 1.5.
    hysteresis?: number;
  };
  // Allow the user to override the automatic selection.
  selectable?: boolean;
};

export type DashboardWidgetConfig = {
  id: string; // A unique UUID.
  // The following widgets are general purpose and customizable:
  // - chart
  // - datatable
  // - grid
  // - livechart
  // - rrd
  // - text
  // - value
  // All other widget types are internal only.
  type:
    | 'chart'
    | 'datatable'
    | 'grid'
    | 'livechart'
    | 'rrd'
    | 'text'
    | 'value'
    | 'system-information' // internal
    | 'filesystems-status'; // internal
  // The widget title.
  title: string;
  hideTitle?: boolean;
  // The number of columns the widget spans. Use with care. Defaults to 1.
  cols?: number;
  // The description of the widget.
  description?: string;
  permissions?: Permissions;
  // The frequency in milliseconds with which the data
  // should be reloaded. Defaults are:
  // - chart: 10000 (10 s)
  // - datatable: 10000
  // - grid: 10000
  // - livechart: 5000
  // - rrd: 60000 (60 s)
  // - text: 10000
  // - value: 10000
  reloadPeriod?: number;
  // Where the data comes from. Supported kinds by widget type:
  // - chart, text, value: `request`, `service`
  // - grid, datatable, filesystems-status: `datastore`
  // - livechart: `request`, `service`, `datastore`
  // - system-information: `service`
  // - rrd: `none` (default)
  dataSource?: DashboardWidgetDataSource;

  grid?: {
    // The grid item configuration.
    item: {
      // Custom CSS class applied to the grid item.
      // This can be a template, too.
      class?: string;
      // The icon that is displayed on the left side of the grid item.
      icon?: string;
      // The template that generates the grid item title.
      title?: string;
      titleClass?: string;
      // The template that generates the grid item content.
      content?: string;
      contentClass?: string;
      // The template to generate the grid item tooltip text.
      tooltip?: string;
      // The template to generate the URL to navigate to when
      // a grid item is clicked.
      url?: string;
      // The minimum width of an item. Defaults to `100px`.
      minWidth?: string;
    };
    // Custom CSS class applied to the grid container.
    class?: string;
    // The empty message. Defaults to `No data to display`.
    emptyMessage?: string;
    // Show an empty message if there is no data. Defaults to `true`.
    hasEmptyMessage?: boolean;
    // Deprecated, use `dataSource`.
    store?: DataStore;
  };

  datatable?: {
    columns: Array<DatatableColumn>;
    columnMode?: 'standard' | 'flex' | 'force';
    sorters?: Array<Sorter>;
    sortType?: 'single' | 'multi';
    // Deprecated, use `dataSource`.
    store?: DataStore;
    hasHeader?: boolean; // Defaults to `true`.
    hasFooter?: boolean; // Defaults to `false`.
  };

  livechart?: LiveChartConfig;

  rrd?: {
    kind: string;
    period: 'hour' | 'day' | 'week' | 'month' | 'year';
  };

  chart?: {
    type: 'doughnut' | 'advanced-doughnut' | 'gauge' | 'advanced-gauge';
    label?: {
      display?: boolean;
      formatter: 'none' | 'label' | 'template';
      formatterConfig?: any;
      color: string; // In hexadecimal format.
      align?: 'bottom' | 'center' | 'end' | 'left' | 'right' | 'start' | 'top' | number;
      anchor?: 'center' | 'end' | 'start';
    };
    legend?: {
      display?: boolean;
      position?: 'left' | 'right' | 'top' | 'bottom' | 'chartArea';
    };
    dataConfig: Array<ChartDataConfig>;
    tooltips?: boolean;
    // Max. height/width of the chart, e.g. `150px`.
    maxHeight?: string;
    maxWidth?: string;
    // In degrees. Defaults to 360.
    circumference?: number;
    // In degrees. Defaults to 0.
    rotation?: number;
    // Deprecated, use `dataSource`.
    request?: Omit<RequestDataSource, 'kind'>;

    // --- gauge | advanced-gauge ---
    min?: number;
    max?: number;
    displayValue?: boolean;
  };

  text?: {
    // Custom CSS class.
    class?: string;
    // Deprecated, use `dataSource`.
    request?: Omit<RequestDataSource, 'kind'>;
  };

  value?: {
    icon?: string;
    // The string or template to render the title.
    title: string;
    // The string or template to render the value.
    value: string;
    // The template to generate the URL to navigate to when
    // the widget is clicked.
    url?: string;
    // Deprecated, use `dataSource`.
    request?: Omit<RequestDataSource, 'kind'>;
  };
};
