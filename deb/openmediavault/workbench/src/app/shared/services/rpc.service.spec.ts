import { HttpTestingController } from '@angular/common/http/testing';
import { fakeAsync, TestBed, tick } from '@angular/core/testing';
import { ToastrModule } from '@openng/ngx-toastr';

import { RpcService } from '~/app/shared/services/rpc.service';
import { TestingModule } from '~/app/testing.module';

describe('RpcService', () => {
  let service: RpcService;
  let httpTesting: HttpTestingController;

  const rpcResponse = (response: any) => ({ response, error: null });
  const runningResponse = (running: boolean) =>
    rpcResponse({ filename: 'f', pos: 0, output: '', running });

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [TestingModule, ToastrModule.forRoot()]
    });
    service = TestBed.inject(RpcService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should not retry the request that starts the task', fakeAsync(() => {
    const error = jest.fn();
    service.requestTaskOutput('Apt', 'upgrade', undefined, undefined, 500, 3).subscribe({ error });
    httpTesting.expectOne('rpc.php').flush(null, { status: 502, statusText: 'Bad Gateway' });
    tick(60000);
    expect(error).toHaveBeenCalledTimes(1);
  }));

  it('should retry polling on connection errors', fakeAsync(() => {
    const next = jest.fn();
    const error = jest.fn();
    service.requestTaskOutput('Apt', 'upgrade', undefined, undefined, 500, 3).subscribe({
      next,
      error
    });
    httpTesting.expectOne('rpc.php').flush(rpcResponse('f'));
    tick(500);
    httpTesting.expectOne('rpc.php').flush(null, { status: 502, statusText: 'Bad Gateway' });
    tick(1000);
    httpTesting.expectOne('rpc.php').error(new ProgressEvent('error'), { status: 0 });
    tick(2000);
    httpTesting.expectOne('rpc.php').flush(runningResponse(false));
    tick(500);
    expect(error).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledTimes(1);
  }));

  it('should not retry polling if the task itself failed', fakeAsync(() => {
    const error = jest.fn();
    service.requestTaskOutput('Apt', 'upgrade', undefined, undefined, 500, 3).subscribe({ error });
    httpTesting.expectOne('rpc.php').flush(rpcResponse('f'));
    tick(500);
    httpTesting
      .expectOne('rpc.php')
      .flush({ error: { message: 'apt-get failed' } }, { status: 500, statusText: 'Error' });
    tick(60000);
    expect(error).toHaveBeenCalledTimes(1);
  }));

  it('should retry polling when the engine daemon is restarting', fakeAsync(() => {
    const next = jest.fn();
    const error = jest.fn();
    service.requestTaskOutput('Apt', 'upgrade', undefined, undefined, 500, 3).subscribe({
      next,
      error
    });
    httpTesting.expectOne('rpc.php').flush(rpcResponse('f'));
    tick(500);
    httpTesting
      .expectOne('rpc.php')
      .flush(
        { error: { message: 'Failed to read from socket: Connection reset by peer' } },
        { status: 500, statusText: 'Error' }
      );
    tick(1000);
    httpTesting.expectOne('rpc.php').flush(runningResponse(false));
    tick(500);
    expect(error).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledTimes(1);
  }));
});
