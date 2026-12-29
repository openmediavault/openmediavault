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
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Input,
  OnDestroy,
  OnInit,
  ViewChild
} from '@angular/core';
import { marker as gettext } from '@jsverse/transloco-keys-manager/marker';
import { Chart, LinearScale, LineController, LineElement, PointElement, Tooltip } from 'chart.js';
import * as _ from 'lodash';
import { Subscription } from 'rxjs';
import { delay } from 'rxjs/operators';

import { DashboardWidgetConfig } from '~/app/core/components/dashboard/models/dashboard-widget-config.model';
import { Unsubscribe } from '~/app/decorators';
import { renderTemplate } from '~/app/functions.helper';
import { translate } from '~/app/i18n.helper';
import { PrefersColorSchemeService } from '~/app/shared/services/prefers-color-scheme.service';
import { UserLocalStorageService } from '~/app/shared/services/user-local-storage.service';

Chart.register(LineController, LineElement, PointElement, LinearScale, Tooltip);

type Readout = {
  label: string;
  value: string;
  text: string;
  color: string;
  lineStyle: string;
};

// The counter values of one entity at the time of a reading.
type Counter = {
  prop: bigint | null;
  per: bigint | null;
};

type Reading = {
  // The time the data has been received, in milliseconds.
  t: number;
  // One entry per series.
  counters: Array<Counter>;
};

type Sample = {
  t: number;
  // One entry per series. `null` if there is no value.
  values: Array<number | null>;
};

type Entity = Reading & {
  item: Record<string, any>;
  samples: Array<Sample>;
};

type LiveChartState = {
  key?: string;
};

// The default line colors, used if a series has no `color`. The Material
// theme colors are grey and thus not suitable.
const COLORS = ['#5dacdf', '#f78f00', '#4cd964', '#e0559f'];
// The line styles, so the series can be told apart without color.
const LINE_STYLES = [
  { name: 'solid', dash: [] },
  { name: 'dashed', dash: [6, 3] },
  { name: 'dotted', dash: [2, 3] }
];

// Convert a kernel counter, e.g. a decimal string that can exceed the
// range of safe integers, to a `bigint`.
const toBigInt = (value: unknown): bigint | null =>
  /^\d{1,20}$/.test(String(value)) ? BigInt(String(value)) : null;

const toNumber = (value: unknown): number | null => {
  const result = _.isNil(value) || value === '' ? NaN : Number(value);
  return Number.isFinite(result) ? result : null;
};

// The difference of a counter, or `null` if one value is missing or the
// counter has been reset in the meantime.
const delta = (previous: bigint | null, current: bigint | null): bigint | null =>
  previous === null || current === null || current < previous ? null : current - previous;

@Component({
  selector: 'omv-dashboard-widget-livechart',
  templateUrl: './dashboard-widget-livechart.component.html',
  styleUrls: ['./dashboard-widget-livechart.component.scss'],
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false
})
export class DashboardWidgetLivechartComponent implements OnInit, OnDestroy {
  @ViewChild('chartCtx', { static: true })
  chartCtx: ElementRef;

  @Input()
  config: DashboardWidgetConfig;

  @Unsubscribe()
  private subscriptions = new Subscription();

  public chart?: Chart;
  public subTitle = '';
  public readouts: Array<Readout> = [];
  // The keys of the entities that can be selected.
  public keys: Array<string> = [];
  // The entity selected by the user, `null` for the automatic selection.
  public selectedKey: string | null = null;

  private entities = new Map<string, Entity>();
  private autoKey: string | null = null;
  private lastTime = 0;

  constructor(
    private prefersColorSchemeService: PrefersColorSchemeService,
    private userLocalStorageService: UserLocalStorageService
  ) {}

  get showSelect(): boolean {
    const livechart = this.config.livechart;
    return !!livechart.selectable && livechart.selection.mode !== 'fixed' && this.keys.length > 0;
  }

  ngOnInit(): void {
    this.sanitizeConfig();
    this.loadState();
    this.chart = this.createChart();
    // The theme class is applied after the change is announced.
    this.subscriptions.add(
      this.prefersColorSchemeService.change$.pipe(delay(0)).subscribe(() => this.render())
    );
  }

  ngOnDestroy(): void {
    this.chart?.destroy();
  }

  public dataChanged(data: any): void {
    const t = Date.now();
    const { chart, selection } = this.config.livechart;
    const windowMs = chart.window * 1000;
    // Keep the samples that are shown and those that are rated.
    const keepMs = Math.max(chart.window, selection.window) * 1000;
    const entities = this.getEntities(data);
    _.forEach(entities, ({ key, item }) => {
      const entity = this.entities.get(key);
      const { values, ...reading } = this.readSeries(item, entity, t, windowMs);
      const samples = _.filter(entity?.samples ?? [], (sample) => sample.t >= t - keepMs);
      if (_.some(values, (value) => value !== null)) {
        samples.push({ t, values });
      }
      this.entities.set(key, { item, ...reading, samples });
    });
    // Forget entities that have not been seen for a while.
    this.entities.forEach((entity, key) => {
      if (entity.t < t - keepMs) {
        this.entities.delete(key);
      }
    });
    this.keys = _.map(entities, 'key');
    // Ignore an empty reading, the entity may not have been delivered yet.
    if (
      this.keys.length > 0 &&
      this.selectedKey !== null &&
      !_.includes(this.keys, this.selectedKey)
    ) {
      this.selectedKey = null;
    }
    this.lastTime = t;
    this.render();
  }

  public onSelect(key: string | null): void {
    this.selectedKey = key;
    this.saveState();
    this.render();
  }

  protected sanitizeConfig() {
    _.defaultsDeep(this.config, {
      reloadPeriod: 5000,
      livechart: {
        keyProp: '',
        chart: {
          window: 300,
          height: '150px',
          ticks: {}
        },
        selection: {
          mode: 'auto',
          window: 300,
          hysteresis: 1.5
        },
        selectable: false
      }
    });
  }

  private loadState(): void {
    const stateId = this.config.id;
    if (!stateId) {
      return;
    }
    const value = this.userLocalStorageService.get(`livechart_state_${stateId}`);
    if (!_.isString(value)) {
      return;
    }
    const state: LiveChartState = JSON.parse(value);
    if (_.isPlainObject(state) && _.isString(state.key)) {
      this.selectedKey = state.key;
    }
  }

  private saveState(): void {
    const stateId = this.config.id;
    if (!stateId) {
      return;
    }
    const state: LiveChartState = {};
    if (this.selectedKey !== null) {
      state.key = this.selectedKey;
    }
    this.userLocalStorageService.set(`livechart_state_${stateId}`, JSON.stringify(state));
  }

  private getEntities(data: any): Array<{ key: string; item: Record<string, any> }> {
    const livechart = this.config.livechart;
    if (this.config.dataSource?.kind !== 'datastore') {
      // A request or service returns a single entity.
      return _.isPlainObject(data) ? [{ key: '', item: data }] : [];
    }
    const result = [];
    _.forEach(data?.data, (item) => {
      const key = _.get(item, livechart.keyProp);
      if (!_.isNil(key) && key !== '') {
        result.push({ key: String(key), item });
      }
    });
    return result;
  }

  /**
   * Read the counters and the values of all series from an entity.
   */
  private readSeries(
    item: Record<string, any>,
    previous: Entity | undefined,
    t: number,
    maxGapMs: number
  ): Reading & { values: Array<number | null> } {
    const series = this.config.livechart.series;
    const counters = _.map(series, (s) => ({
      prop: s.kind === 'counter' || s.kind === 'ratio' ? toBigInt(_.get(item, s.prop)) : null,
      per: s.kind === 'ratio' && s.per ? toBigInt(_.get(item, s.per)) : null
    }));
    const prev = previous && t > previous.t && t - previous.t <= maxGapMs ? previous : undefined;
    const seconds = prev ? (t - prev.t) / 1000 : 0;
    const values = _.map(series, (s, index): number | null => {
      const current = counters[index];
      const scale = s.scale ?? 1;
      if (s.kind === 'counter') {
        const diff = prev ? delta(prev.counters[index].prop, current.prop) : null;
        return diff === null ? null : (Number(diff) / seconds) * scale;
      }
      if (s.kind === 'ratio') {
        const diffProp = prev ? delta(prev.counters[index].prop, current.prop) : null;
        const diffPer = prev ? delta(prev.counters[index].per, current.per) : null;
        return diffProp === null || diffPer === null || diffPer === 0n
          ? null
          : (Number(diffProp) / Number(diffPer)) * scale;
      }
      const value = toNumber(_.get(item, s.prop));
      return value === null ? null : value * scale;
    });
    return { t, counters, values };
  }

  // Rate an entity: the mean over the samples of the time window of the
  // sum of the absolute values of all series.
  private scoreEntity(entity: Entity, since: number): number {
    const samples = _.filter(entity.samples, (sample) => sample.t >= since);
    if (samples.length === 0) {
      return 0;
    }
    return _.meanBy(samples, (sample) =>
      _.sumBy(sample.values, (value) => (value === null ? 0 : Math.abs(value)))
    );
  }

  /**
   * Get the key of the entity to be shown. The automatic selection keeps
   * the current entity until another one exceeds its score by the
   * configured factor.
   */
  private getSelectedKey(): string | null {
    const selection = this.config.livechart.selection;
    if (selection.mode === 'fixed') {
      return _.includes(this.keys, selection.key) ? selection.key : null;
    }
    if (this.selectedKey !== null && _.includes(this.keys, this.selectedKey)) {
      return this.selectedKey;
    }
    const since = this.lastTime - selection.window * 1000;
    const scores = new Map<string, number>();
    _.forEach(this.keys, (key) => scores.set(key, this.scoreEntity(this.entities.get(key), since)));
    const best = _.maxBy(this.keys, (key) => scores.get(key));
    if (_.isUndefined(best)) {
      return null;
    }
    const hysteresis = selection.hysteresis;
    if (this.autoKey !== null && this.autoKey !== best && scores.has(this.autoKey)) {
      this.autoKey = scores.get(best) > scores.get(this.autoKey) * hysteresis ? best : this.autoKey;
    } else {
      this.autoKey = best;
    }
    return this.autoKey;
  }

  private getCssColor(name: string, fallback: string): string {
    const value = getComputedStyle(document.body).getPropertyValue(name).trim();
    return value || fallback;
  }

  private getSeriesColor(index: number): string {
    return this.config.livechart.series[index].color || COLORS[index % COLORS.length];
  }

  private getSeriesLineStyle(index: number) {
    const style = this.config.livechart.series[index].style;
    return _.find(LINE_STYLES, { name: style }) ?? LINE_STYLES[index % LINE_STYLES.length];
  }

  private formatValue(template: string | undefined, value: number): string {
    if (_.isString(template)) {
      return renderTemplate(template, { value });
    }
    return String(_.round(value, 1));
  }

  private createChart(): Chart {
    return new Chart(this.chartCtx.nativeElement, {
      type: 'line',
      data: { datasets: [] },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              title: () => '',
              label: (item): string => {
                const series = this.config.livechart.series[item.datasetIndex];
                const value = this.formatValue(
                  series.value ?? this.config.livechart.chart.ticks.value,
                  Math.abs(item.parsed.y)
                );
                return `${translate(series.label)}: ${value}`;
              }
            }
          }
        },
        scales: {
          x: { type: 'linear' },
          y: { type: 'linear' }
        }
      }
    });
  }

  private render(): void {
    const livechart = this.config.livechart;
    const key = this.getSelectedKey();
    const entity = key === null ? undefined : this.entities.get(key);
    const samples = entity?.samples ?? [];
    const last = _.last(samples);
    // The newest sample is only current if it is from the last reading.
    const current = last?.t === this.lastTime ? last : undefined;
    this.subTitle =
      entity && livechart.subTitle ? renderTemplate(livechart.subTitle, entity.item) : '';
    this.readouts = _.map(livechart.series, (series, index) => {
      const value = current?.values[index];
      return {
        label: series.label,
        value: _.isNil(value)
          ? '-'
          : this.formatValue(series.value ?? livechart.chart.ticks.value, Math.abs(value)),
        text: entity && series.text ? renderTemplate(series.text, entity.item) : '',
        color: this.getSeriesColor(index),
        lineStyle: this.getSeriesLineStyle(index).name
      };
    });
    this.updateChart(samples);
  }

  private updateChart(samples: Array<Sample>): void {
    if (!this.chart) {
      return;
    }
    const livechart = this.config.livechart;
    const windowSeconds = livechart.chart.window;
    const textColor = this.getCssColor('--mat-sys-on-surface-variant', '#666666');
    const gridColor = this.getCssColor('--mat-sys-outline-variant', '#cccccc');
    this.chart.data.datasets = _.map(livechart.series, (series, index) => {
      const sign = series.plot === 'below' ? -1 : 1;
      const color = this.getSeriesColor(index);
      return {
        data: _.map(samples, (sample) => ({
          x: (sample.t - this.lastTime) / 1000,
          y: _.isNil(sample.values[index]) ? null : sign * sample.values[index]
        })),
        borderColor: color,
        backgroundColor: color,
        borderDash: this.getSeriesLineStyle(index).dash,
        borderWidth: 2,
        pointRadius: 0,
        pointHoverRadius: 3
      };
    });
    const options = this.chart.options as Record<string, any>;
    options.scales.x = {
      type: 'linear',
      min: -windowSeconds,
      max: 0,
      grid: { color: gridColor },
      ticks: {
        color: textColor,
        maxRotation: 0,
        stepSize: Math.max(10, Math.round(windowSeconds / 5 / 10) * 10),
        callback: (value: number): string => {
          if (value === 0) {
            return translate(gettext('now'));
          }
          return windowSeconds <= 120 ? `${value} s` : `${_.round(value / 60, 1)} min`;
        }
      }
    };
    options.scales.y = {
      type: 'linear',
      min: livechart.chart.min,
      max: livechart.chart.max,
      grid: { color: gridColor },
      ticks: {
        color: textColor,
        callback: (value: number): string =>
          this.formatValue(livechart.chart.ticks.value, Math.abs(value))
      }
    };
    this.chart.update('none');
  }
}
