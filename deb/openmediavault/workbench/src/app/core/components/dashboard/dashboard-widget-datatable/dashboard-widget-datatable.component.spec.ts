import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { ToastrModule } from '@openng/ngx-toastr';

import { DashboardModule } from '~/app/core/components/dashboard/dashboard.module';
import { DashboardWidgetComponent } from '~/app/core/components/dashboard/dashboard-widget/dashboard-widget.component';
import { DashboardWidgetDatatableComponent } from '~/app/core/components/dashboard/dashboard-widget-datatable/dashboard-widget-datatable.component';
import { DatatableComponent } from '~/app/shared/components/datatable/datatable.component';
import { TestingModule } from '~/app/testing.module';

describe('DashboardWidgetDatatableComponent', () => {
  let component: DashboardWidgetDatatableComponent;
  let fixture: ComponentFixture<DashboardWidgetDatatableComponent>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      declarations: [DashboardWidgetDatatableComponent],
      imports: [DashboardModule, TestingModule, ToastrModule.forRoot()]
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(DashboardWidgetDatatableComponent);
    component = fixture.componentInstance;
    component.config = {
      id: '288d9453-72f0-4aca-9d8f-e4582b6b07b4',
      type: 'datatable',
      title: 'xyz'
    };
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should update the table when the widget emits new rows', () => {
    const widget = fixture.debugElement.query(By.directive(DashboardWidgetComponent));
    const table = fixture.debugElement.query(By.directive(DatatableComponent));
    const rows = [{ name: 'eth0' }];
    widget.componentInstance.dataChangedEvent.emit({ data: rows, total: 1 });
    fixture.detectChanges();
    expect(table.componentInstance.rows).toEqual(rows);
  });
});
