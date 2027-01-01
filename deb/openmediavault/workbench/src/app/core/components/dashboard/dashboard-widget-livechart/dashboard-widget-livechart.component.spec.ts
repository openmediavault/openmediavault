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
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';

import { DashboardModule } from '~/app/core/components/dashboard/dashboard.module';
import { DashboardWidgetComponent } from '~/app/core/components/dashboard/dashboard-widget/dashboard-widget.component';
import { DashboardWidgetLivechartComponent } from '~/app/core/components/dashboard/dashboard-widget-livechart/dashboard-widget-livechart.component';
import { DashboardWidgetConfig } from '~/app/core/components/dashboard/models/dashboard-widget-config.model';
import { UserLocalStorageService } from '~/app/shared/services/user-local-storage.service';
import { TestingModule } from '~/app/testing.module';

describe('DashboardWidgetLivechartComponent', () => {
  let component: DashboardWidgetLivechartComponent;
  let fixture: ComponentFixture<DashboardWidgetLivechartComponent>;
  let now: number;
  let localStorage: { get: ReturnType<typeof vi.fn>; set: ReturnType<typeof vi.fn> };

  const create = (config: DashboardWidgetConfig) => {
    fixture = TestBed.createComponent(DashboardWidgetLivechartComponent);
    component = fixture.componentInstance;
    component.config = config;
    fixture.detectChanges();
  };

  const tick = (data: any, ms: number = 5000) => {
    now += ms;
    component.dataChanged(data);
  };

  beforeEach(async () => {
    now = 1_000_000;
    localStorage = { get: vi.fn(() => null), set: vi.fn() };
    vi.spyOn(Date, 'now').mockImplementation(() => now);
    await TestBed.configureTestingModule({
      declarations: [DashboardWidgetLivechartComponent],
      imports: [DashboardModule, TestingModule],
      providers: [{ provide: UserLocalStorageService, useValue: localStorage }]
    }).compileComponents();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('request', () => {
    beforeEach(() => {
      create({
        id: 'a4dc56ac-69ff-44a4-a5d0-0d48fd0a2e5b',
        type: 'livechart',
        title: 'foo',
        dataSource: { kind: 'request', service: 'System', method: 'getInformation' },
        livechart: {
          subTitle: 'Memory: {{ memUsed }}',
          series: [
            { prop: 'busy', per: 'total', kind: 'ratio', scale: 100, label: 'CPU' },
            { prop: 'mem', label: 'Memory', text: 'Used: {{ memUsed }}' }
          ],
          chart: { min: 0, max: 100, ticks: { value: '{{ value | tofixed(0) }} %' } }
        }
      });
    });

    it('should create', () => {
      expect(component).toBeTruthy();
      expect(component.config.livechart.chart.height).toBe('150px');
    });

    it('should show no data before the second reading', () => {
      tick({ busy: '100', total: '1000', mem: '40', memUsed: '1' });
      expect(component.readouts.map((r) => r.value)).toEqual(['-', '40 %']);
      expect(component.subTitle).toBe('Memory: 1');
      expect(component.readouts.map((r) => r.text)).toEqual(['', 'Used: 1']);
    });

    it('should show the ratio and the value', () => {
      tick({ busy: '100', total: '1000', mem: '40', memUsed: '1' });
      tick({ busy: '125', total: '1100', mem: '42', memUsed: '2' });
      expect(component.readouts.map((r) => r.value)).toEqual(['25 %', '42 %']);
      const datasets: Array<any> = component.chart.data.datasets;
      expect(datasets[0].data).toEqual([
        { x: -5, y: null },
        { x: 0, y: 25 }
      ]);
      expect(datasets[1].data).toEqual([
        { x: -5, y: 40 },
        { x: 0, y: 42 }
      ]);
    });

    it('should render sanitized HTML in the subTitle and text', () => {
      component.config.livechart.subTitle =
        '<strong>{{ memUsed }}</strong><script>alert(1)</script>';
      component.config.livechart.series[1].text = '<b>Used: {{ memUsed }}</b>';
      tick({ busy: '100', total: '1000', mem: '40', memUsed: '1' });
      fixture.debugElement.query(
        By.directive(DashboardWidgetComponent)
      ).componentInstance.firstLoad = false;
      fixture.detectChanges();
      const subTitle: HTMLElement = fixture.nativeElement.querySelector('.subtitle');
      expect(subTitle.innerHTML).toContain('<strong>1</strong>');
      expect(subTitle.innerHTML).not.toContain('script');
      expect(subTitle.textContent).not.toContain('alert');
      const text: HTMLElement = fixture.nativeElement.querySelector('.readout-text');
      expect(text.innerHTML).toBe('<b>Used: 1</b>');
    });

    it('should show a gap if there is no value', () => {
      tick({ busy: '100', total: '1000', mem: '40' });
      tick({ busy: '100', total: '1000', mem: '40' });
      expect(component.readouts[0].value).toBe('-');
    });

    it('should scale a plain value', () => {
      component.config.livechart.series[1].scale = 100;
      tick({ busy: '100', total: '1000', mem: '0.4', memUsed: '1' });
      expect(component.readouts[1].value).toBe('40 %');
    });

    it('should configure the line style', () => {
      component.config.livechart.series[1].style = 'dotted';
      tick({ busy: '100', total: '1000', mem: '40', memUsed: '1' });
      expect(component.readouts[1].lineStyle).toBe('dotted');
      const datasets: Array<any> = component.chart.data.datasets;
      expect(datasets[1].borderDash).toEqual([2, 3]);
    });
  });

  describe('datastore', () => {
    /* eslint-disable @typescript-eslint/naming-convention */
    const device = (name: string, rx: string, tx: string) => ({
      devicename: name,
      stats: { rx_bytes: rx, tx_bytes: tx }
    });
    /* eslint-enable @typescript-eslint/naming-convention */

    const config = (): DashboardWidgetConfig => ({
      id: '05e6ac46-c1c9-4e2e-b9e0-dbd1c2a9b5c4',
      type: 'livechart',
      title: 'foo',
      dataSource: { kind: 'datastore', data: [] },
      livechart: {
        keyProp: 'devicename',
        subTitle: '{{ devicename }}',
        series: [
          { prop: 'stats.rx_bytes', kind: 'counter', label: 'In' },
          { prop: 'stats.tx_bytes', kind: 'counter', plot: 'below', label: 'Out' }
        ],
        chart: { ticks: { value: '{{ value }}/s' } },
        selectable: true
      }
    });

    beforeEach(() => {
      create(config());
    });

    it('should select the busiest entity', () => {
      tick({ data: [device('eth0', '0', '0'), device('eth1', '0', '0')] });
      expect(component.subTitle).toBe('eth0');
      tick({ data: [device('eth0', '5000', '0'), device('eth1', '50000', '0')] });
      expect(component.subTitle).toBe('eth1');
      expect(component.readouts.map((r) => r.value)).toEqual(['10000/s', '0/s']);
    });

    it('should draw the series below the zero line', () => {
      tick({ data: [device('eth0', '0', '0')] });
      tick({ data: [device('eth0', '0', '5000')] });
      const datasets: Array<any> = component.chart.data.datasets;
      expect(datasets[1].data).toEqual([{ x: 0, y: -1000 }]);
    });

    it('should not switch to an entity with a small lead', () => {
      tick({ data: [device('eth0', '0', '0'), device('eth1', '0', '0')] });
      tick({ data: [device('eth0', '10000', '0'), device('eth1', '5000', '0')] });
      expect(component.subTitle).toBe('eth0');
      tick({ data: [device('eth0', '20000', '0'), device('eth1', '28000', '0')] });
      expect(component.subTitle).toBe('eth0');
    });

    it('should use the entity selected by the user', () => {
      tick({ data: [device('eth0', '0', '0'), device('eth1', '0', '0')] });
      tick({ data: [device('eth0', '5000', '0'), device('eth1', '50000', '0')] });
      component.onSelect('eth0');
      expect(component.subTitle).toBe('eth0');
      component.onSelect(null);
      expect(component.subTitle).toBe('eth1');
    });

    it('should save the selection and restore it', () => {
      tick({ data: [device('eth0', '0', '0'), device('eth1', '0', '0')] });
      component.onSelect('eth1');
      expect(localStorage.set).toHaveBeenLastCalledWith(
        'livechart_state_05e6ac46-c1c9-4e2e-b9e0-dbd1c2a9b5c4',
        JSON.stringify({ key: 'eth1' })
      );
      component.onSelect(null);
      expect(localStorage.set).toHaveBeenLastCalledWith(
        'livechart_state_05e6ac46-c1c9-4e2e-b9e0-dbd1c2a9b5c4',
        '{}'
      );
      localStorage.get.mockReturnValue(JSON.stringify({ key: 'eth1' }));
      create(config());
      expect(component.selectedKey).toBe('eth1');
      tick({ data: [device('eth0', '0', '0'), device('eth1', '0', '0')] });
      expect(component.subTitle).toBe('eth1');
    });

    it('should ignore a stored selection that is not available', () => {
      localStorage.get.mockReturnValue(JSON.stringify({ key: 'eth9' }));
      create(config());
      expect(component.selectedKey).toBe('eth9');
      tick({ data: [device('eth0', '0', '0'), device('eth1', '0', '0')] });
      expect(component.subTitle).toBe('eth0');
      expect(component.selectedKey).toBeNull();
    });

    it('should select a new entity if the selected one disappeared', () => {
      tick({ data: [device('eth0', '0', '0'), device('eth1', '0', '0')] });
      component.onSelect('eth1');
      tick({ data: [device('eth0', '0', '0')] });
      expect(component.subTitle).toBe('eth0');
      expect(component.selectedKey).toBeNull();
    });

    it('should not offer a selection for a fixed entity', () => {
      component.config.livechart.selection.mode = 'fixed';
      tick({ data: [device('eth0', '0', '0')] });
      expect(component.showSelect).toBe(false);
    });

    it('should rate the entities over the selection window', () => {
      component.config.livechart.chart.window = 10;
      component.config.livechart.selection.window = 60;
      tick({ data: [device('eth0', '0', '0'), device('eth1', '0', '0')] });
      tick({ data: [device('eth0', '100000', '0'), device('eth1', '0', '0')] });
      tick({ data: [device('eth0', '100000', '0'), device('eth1', '5000', '0')] });
      tick({ data: [device('eth0', '100000', '0'), device('eth1', '10000', '0')] });
      expect(component.subTitle).toBe('eth0');
    });

    it('should ignore entities without a key', () => {
      tick({ data: [{ stats: {} }, device('eth0', '0', '0')] });
      expect(component.keys).toEqual(['eth0']);
    });

    it('should handle counters larger than 2^53', () => {
      tick({ data: [device('eth0', '18446744073709551000', '0')] });
      tick({ data: [device('eth0', '18446744073709551600', '0')] }, 2000);
      expect(component.readouts[0].value).toBe('300/s');
    });

    it('should start a new baseline if a counter was reset', () => {
      tick({ data: [device('eth0', '6000', '0')] });
      tick({ data: [device('eth0', '100', '0')] });
      expect(component.readouts[0].value).toBe('-');
      tick({ data: [device('eth0', '600', '0')] });
      expect(component.readouts[0].value).toBe('100/s');
    });

    it('should start a new baseline after a long gap', () => {
      tick({ data: [device('eth0', '1000', '0')] });
      tick({ data: [device('eth0', '9000', '0')] }, 300001);
      expect(component.readouts[0].value).toBe('-');
      expect(component.chart.data.datasets[0].data).toEqual([]);
    });
  });
});
