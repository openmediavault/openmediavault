import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';

import { DashboardPageComponent } from '~/app/core/pages/dashboard-page/dashboard-page.component';
import { PagesModule } from '~/app/core/pages/pages.module';
import { TestingModule } from '~/app/testing.module';

describe('DashboardPageComponent', () => {
  let component: DashboardPageComponent;
  let fixture: ComponentFixture<DashboardPageComponent>;
  let originalResizeObserver: typeof ResizeObserver;
  let resizeCallback: (entries: any[]) => void;
  let observed: Element[];

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [PagesModule, TestingModule]
    }).compileComponents();
  }));

  beforeEach(() => {
    originalResizeObserver = window.ResizeObserver;
    observed = [];
    (window as any).ResizeObserver = class {
      constructor(cb: (entries: any[]) => void) {
        resizeCallback = cb;
      }
      observe(el: Element) {
        observed.push(el);
      }
      disconnect() {
        observed = [];
      }
    };
    fixture = TestBed.createComponent(DashboardPageComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    window.ResizeObserver = originalResizeObserver;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should layout the widgets', () => {
    component.widgets = [
      {
        id: 'e9b4b0e7-4e7e-4e6b-9c9e-0e4f3c8c8e6b',
        type: 'text',
        title: 'Test',
        cols: 2,
        dataSource: { kind: 'none' }
      }
    ];
    fixture.detectChanges();
    const widget: HTMLElement = fixture.nativeElement.querySelector('.widgets-container > div');
    expect(widget.style.getPropertyValue('--cols')).toBe('2');
    expect(observed).toEqual([widget]);
    resizeCallback([{ target: widget, borderBoxSize: [{ blockSize: 121 }] }]);
    expect(widget.style.gridRowEnd).toBe('span 61');
    fixture.destroy();
    expect(observed).toEqual([]);
  });
});
