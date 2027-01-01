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
import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  OnInit,
  QueryList,
  ViewChildren
} from '@angular/core';
import { marker as gettext } from '@jsverse/transloco-keys-manager/marker';
import * as _ from 'lodash';
import { Subscription } from 'rxjs';

import { DashboardWidgetConfig } from '~/app/core/components/dashboard/models/dashboard-widget-config.model';
import { DashboardWidgetConfigService } from '~/app/core/services/dashboard-widget-config.service';
import { Unsubscribe } from '~/app/decorators';

// Must match `grid-auto-rows` in the SCSS file.
const GRID_ROW_HEIGHT = 2;

@Component({
  selector: 'omv-dashboard-page',
  templateUrl: './dashboard-page.component.html',
  styleUrls: ['./dashboard-page.component.scss'],
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false
})
export class DashboardPageComponent implements OnInit, AfterViewInit, OnDestroy {
  @ViewChildren('widgetEl')
  widgetElements: QueryList<ElementRef<HTMLElement>>;

  @Unsubscribe()
  private subscriptions = new Subscription();

  public widgets: Array<DashboardWidgetConfig> = [];

  public notConfiguredMessage: string = gettext(
    "The dashboard has not yet been configured. To personalize it, please go to the <a href='#/dashboard/settings'>settings page</a>."
  );

  // Let each widget span as many grid rows as its content is high.
  private resizeObserver = new ResizeObserver((entries) => {
    entries.forEach(({ target, borderBoxSize }) => {
      const rows = Math.ceil(borderBoxSize[0].blockSize / GRID_ROW_HEIGHT);
      (target as HTMLElement).style.gridRowEnd = `span ${rows}`;
    });
  });

  constructor(private dashboardWidgetConfigService: DashboardWidgetConfigService) {}

  ngOnInit(): void {
    this.subscriptions.add(
      this.dashboardWidgetConfigService.configs$.subscribe(
        (widgets: Array<DashboardWidgetConfig>) => {
          const enabledWidgets: Array<string> = this.dashboardWidgetConfigService.getEnabled();
          this.widgets = [];
          _.forEach(enabledWidgets, (id) => {
            const widget = _.find(widgets, ['id', id]);
            if (!_.isUndefined(widget)) {
              this.widgets.push(widget);
            }
          });
        }
      )
    );
  }

  ngAfterViewInit(): void {
    this.subscriptions.add(this.widgetElements.changes.subscribe(() => this.observeWidgets()));
    this.observeWidgets();
  }

  ngOnDestroy(): void {
    this.resizeObserver.disconnect();
  }

  private observeWidgets(): void {
    this.resizeObserver.disconnect();
    this.widgetElements.forEach((widget) => this.resizeObserver.observe(widget.nativeElement));
  }
}
