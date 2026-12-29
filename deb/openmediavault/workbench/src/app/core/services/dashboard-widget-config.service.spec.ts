import { HttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom, of } from 'rxjs';

import { DashboardWidgetConfigService } from '~/app/core/services/dashboard-widget-config.service';
import { AuthSessionService } from '~/app/shared/services/auth-session.service';
import { TestingModule } from '~/app/testing.module';

describe('DashboardWidgetConfigService', () => {
  let service: DashboardWidgetConfigService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [TestingModule]
    });
    service = TestBed.inject(DashboardWidgetConfigService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should convert the legacy data source keys', async () => {
    const widgets = [
      { type: 'value', value: { request: { service: 'a', method: 'b' } } },
      { type: 'grid', grid: { store: { data: [] } } }
    ];
    vi.spyOn(TestBed.inject(HttpClient), 'get').mockReturnValue(of(widgets));
    vi.spyOn(TestBed.inject(AuthSessionService), 'getPermissions').mockReturnValue({
      role: ['admin']
    } as any);
    const result = await firstValueFrom(service.load());
    expect(result[0].dataSource).toEqual({ kind: 'request', service: 'a', method: 'b' });
    expect(result[1].dataSource).toEqual({ kind: 'datastore', data: [] });
  });
});
