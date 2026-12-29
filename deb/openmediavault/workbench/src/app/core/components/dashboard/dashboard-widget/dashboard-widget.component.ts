import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  Input,
  OnInit,
  Output
} from '@angular/core';
import * as _ from 'lodash';
import { EMPTY, identity, Observable, of, Subscription, throwError, timer } from 'rxjs';
import { catchError, finalize, map, take } from 'rxjs/operators';

import { DashboardWidgetConfig } from '~/app/core/components/dashboard/models/dashboard-widget-config.model';
import { Unsubscribe } from '~/app/decorators';
import { mergeFormatted } from '~/app/functions.helper';
import { DataStoreService } from '~/app/shared/services/data-store.service';
import { RpcService } from '~/app/shared/services/rpc.service';
import { SystemInformationService } from '~/app/shared/services/system-information.service';

@Component({
  selector: 'omv-dashboard-widget',
  templateUrl: './dashboard-widget.component.html',
  styleUrls: ['./dashboard-widget.component.scss'],
  changeDetection: ChangeDetectionStrategy.Eager,
  standalone: false
})
export class DashboardWidgetComponent implements OnInit {
  @Input()
  config: DashboardWidgetConfig;

  @Output()
  readonly dataChangedEvent = new EventEmitter<any>();

  @Unsubscribe()
  private subscriptions: Subscription = new Subscription();

  public loading = false;
  public firstLoad = true;
  public error: any | boolean = false;

  constructor(
    private dataStoreService: DataStoreService,
    private rpcService: RpcService,
    private systemInformationService: SystemInformationService
  ) {}

  ngOnInit(): void {
    this.sanitizeConfig();
    this.reloadData();
  }

  protected sanitizeConfig() {
    _.defaultsDeep(this.config, {
      hideTitle: false
    });
  }

  protected isAutoReloadable(): boolean {
    return _.isNumber(this.config?.reloadPeriod) && this.config.reloadPeriod > 0;
  }

  protected getLoadData(): Observable<any> {
    const dataSource = this.config?.dataSource;
    if (!_.isPlainObject(dataSource)) {
      return EMPTY;
    }
    switch (dataSource.kind) {
      case 'none':
        return of(undefined);
      case 'datastore':
        // The store applies `transform` to every item itself.
        return this.dataStoreService.load(dataSource);
      case 'request':
        return this.rpcService[dataSource.task ? 'requestTask' : 'request'](
          dataSource.service,
          dataSource.method,
          dataSource.params
        ).pipe(map((res) => mergeFormatted(res, dataSource.transform)));
      case 'service':
        if (dataSource.name === 'system-information') {
          return this.systemInformationService.systemInfo$.pipe(
            map((res) => mergeFormatted(res, dataSource.transform))
          );
        }
        break;
    }
    return throwError(() => new Error('Unsupported data source.'));
  }

  protected reloadData(): void {
    this.loading = true;
    // A service pushes new data itself, so stay subscribed.
    const isPushed = this.config?.dataSource?.kind === 'service';
    // Store the subscription to clean it up correctly when the
    // component is destroyed before the subscription completes.
    // `take(1)` will unsubscribe the subscription automatically
    // otherwise.
    this.subscriptions.add(
      this.getLoadData()
        .pipe(
          catchError((error) => {
            // Do not show an error notification.
            error.preventDefault?.();
            this.error = error;
            return EMPTY;
          }),
          finalize(() => {
            this.loading = false;
            this.firstLoad = false;
            // Reload the data after N seconds?
            if (!isPushed && this.isAutoReloadable()) {
              // Store the timer subscription to unsubscribe
              // correctly when the widget component is destroyed
              // before the subscription completes.
              this.subscriptions.add(
                timer(this.config.reloadPeriod)
                  .pipe(take(1))
                  .subscribe(() => {
                    this.reloadData();
                  })
              );
            }
          }),
          isPushed ? identity : take(1)
        )
        .subscribe((data: any) => {
          this.loading = false;
          this.firstLoad = false;
          this.error = false;
          this.dataChangedEvent.emit(data);
        })
    );
  }
}
