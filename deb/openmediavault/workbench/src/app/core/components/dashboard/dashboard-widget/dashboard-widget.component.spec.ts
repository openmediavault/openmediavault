import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';

import { DashboardModule } from '~/app/core/components/dashboard/dashboard.module';
import { DashboardWidgetComponent } from '~/app/core/components/dashboard/dashboard-widget/dashboard-widget.component';
import { RpcService } from '~/app/shared/services/rpc.service';
import { SystemInformationService } from '~/app/shared/services/system-information.service';
import { TestingModule } from '~/app/testing.module';

describe('DashboardWidgetComponent', () => {
  let component: DashboardWidgetComponent;
  let fixture: ComponentFixture<DashboardWidgetComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [DashboardWidgetComponent],
      imports: [DashboardModule, TestingModule]
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(DashboardWidgetComponent);
    component = fixture.componentInstance;
    component.config = {
      id: '7ad74159-ce98-4d9a-a47a-1540a8a2ffe4',
      title: 'foo',
      type: 'value',
      value: {
        title: 'bar',
        value: '{{ xyz }} abc'
      }
    };
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should subscribe to a service data source without requesting', () => {
    const info = { memTotal: 3, memAvailable: 1 };
    const source$ = new Subject<any>();
    (TestBed.inject(SystemInformationService) as any).systemInfo$ = source$;
    const request = vi.spyOn(TestBed.inject(RpcService), 'request');
    const emitted: any[] = [];
    component.dataChangedEvent.subscribe((data) => emitted.push(data));
    component.config.dataSource = {
      kind: 'service',
      name: 'system-information',
      transform: { memUsed: '{{ memTotal - memAvailable }}' }
    };
    component.ngOnInit();
    source$.next(info);
    source$.next(info);
    expect(emitted.map((data) => data.memUsed)).toEqual(['2', '2']);
    expect(info).toEqual({ memTotal: 3, memAvailable: 1 });
    expect(component.loading).toBe(false);
    expect(component.firstLoad).toBe(false);
    expect(request).not.toHaveBeenCalled();
  });

  it('should show an error for an unknown service', () => {
    component.config.dataSource = { kind: 'service', name: 'foo' as any };
    component.ngOnInit();
    expect(component.error).toBeTruthy();
  });

  it('should load a datastore', () => {
    const emitted: any[] = [];
    component.dataChangedEvent.subscribe((data) => emitted.push(data));
    component.config.dataSource = {
      kind: 'datastore',
      data: [{ a: 1 }],
      transform: { b: '{{ a + 1 }}' }
    };
    component.ngOnInit();
    expect(emitted).toEqual([{ data: [{ a: 1, b: '2' }], total: 1 }]);
  });

  it('should only refresh without data', () => {
    const emitted: any[] = [];
    component.dataChangedEvent.subscribe((data) => emitted.push(data));
    component.config.dataSource = { kind: 'none' };
    component.ngOnInit();
    expect(emitted).toEqual([undefined]);
  });
});
