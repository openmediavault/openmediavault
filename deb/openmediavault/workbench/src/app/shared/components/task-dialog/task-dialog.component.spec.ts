import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';
import { MAT_DIALOG_DATA } from '@angular/material/dialog';
import { of, throwError } from 'rxjs';

import { ComponentsModule } from '~/app/shared/components/components.module';
import { TaskDialogComponent } from '~/app/shared/components/task-dialog/task-dialog.component';
import { RpcService } from '~/app/shared/services/rpc.service';
import { TestingModule } from '~/app/testing.module';

describe('TaskDialogComponent', () => {
  let component: TaskDialogComponent;
  let fixture: ComponentFixture<TaskDialogComponent>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [ComponentsModule, TestingModule],
      providers: [{ provide: MAT_DIALOG_DATA, useValue: {} }]
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(TaskDialogComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should hide the stop button of an uninterruptible task', () => {
    const dialog = new TaskDialogComponent(null, null, { uninterruptible: true });
    expect(dialog.config.buttons.stop.hidden).toBe(true);
    expect(component.config.buttons.stop.hidden).toBe(false);
  });

  it('should not be closable while an uninterruptible task is running', () => {
    component.config.uninterruptible = true;
    component.running = true;
    expect(component.canClose()).toBe(false);
    component.running = false;
    expect(component.canClose()).toBe(true);
    component.config.uninterruptible = false;
    component.running = true;
    expect(component.canClose()).toBe(true);
  });

  describe('on destroy while running', () => {
    const destroyWhileRunning = (uninterruptible: boolean) => {
      const stopTask = jest.spyOn(TestBed.inject(RpcService), 'stopTask').mockReturnValue(of({}));
      component.config.uninterruptible = uninterruptible;
      Object.assign(component, { running: true, filename: 'f' });
      fixture.destroy();
      return stopTask;
    };

    it('should stop the task', () => {
      expect(destroyWhileRunning(false)).toHaveBeenCalledWith('f');
    });

    it('should leave an uninterruptible task running', () => {
      expect(destroyWhileRunning(true)).not.toHaveBeenCalled();
    });
  });

  it.each([
    [true, true],
    [false, false]
  ])(
    'should set close dialog result on connection loss (successOnConnectionLoss=%s)',
    (successOnConnectionLoss, result) => {
      component.config.uninterruptible = true;
      component.config.successOnConnectionLoss = successOnConnectionLoss;
      component.config.request = { service: 'Apt', method: 'upgrade' };
      jest
        .spyOn(TestBed.inject(RpcService), 'requestTaskOutput')
        .mockReturnValue(throwError(() => new Error('Connection lost')));
      component.onStart();
      expect(component.getDialogResult()).toBe(result);
    }
  );
});
