import { HTTP_INTERCEPTORS, HttpClient, HttpErrorResponse } from '@angular/common/http';
import { HttpTestingController } from '@angular/common/http/testing';
import { fakeAsync, TestBed, tick } from '@angular/core/testing';
import { Router } from '@angular/router';
import { ToastrModule } from '@openng/ngx-toastr';

import { HttpErrorInterceptorService } from '~/app/shared/services/http-error-interceptor.service';
import { TestingModule } from '~/app/testing.module';

describe('HttpErrorInterceptorService', () => {
  let http: HttpClient;
  let httpTesting: HttpTestingController;
  let router: Router;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [TestingModule, ToastrModule.forRoot()],
      providers: [
        {
          provide: HTTP_INTERCEPTORS,
          useClass: HttpErrorInterceptorService,
          multi: true
        }
      ]
    });
    http = TestBed.inject(HttpClient);
    httpTesting = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
  });

  afterEach(() => {
    httpTesting.verify();
  });

  it('should redirect to /503 on status 503', fakeAsync(() => {
    const navigate = vi.spyOn(router, 'navigate').mockImplementation(() => undefined);
    http.get('/test').subscribe({ error: () => {} });
    httpTesting.expectOne('/test').flush(null, { status: 503, statusText: 'Service Unavailable' });
    tick(5);
    expect(navigate).toHaveBeenCalledWith(['/503']);
  }));

  it('should allow canceling the redirect to /503', fakeAsync(() => {
    const navigate = vi.spyOn(router, 'navigate').mockImplementation(() => undefined);
    http.get('/test').subscribe({
      error: (err: HttpErrorResponse) => {
        (err as any).preventDefault?.();
      }
    });
    httpTesting.expectOne('/test').flush(null, { status: 503, statusText: 'Service Unavailable' });
    tick(10);
    expect(navigate).not.toHaveBeenCalled();
  }));
});
