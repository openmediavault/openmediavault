import { TestBed } from '@angular/core/testing';

import { TaskDialogComponent } from '~/app/shared/components/task-dialog/task-dialog.component';
import { DialogService } from '~/app/shared/services/dialog.service';
import { SharedModule } from '~/app/shared/shared.module';
import { TestingModule } from '~/app/testing.module';

describe('DialogService', () => {
  let service: DialogService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [SharedModule, TestingModule]
    });
    service = TestBed.inject(DialogService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  describe('ESC', () => {
    const pressEscape = () =>
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));

    it.each([
      [false, true],
      [true, false]
    ])('should close a running task dialog (uninterruptible=%s): %s', (uninterruptible, closed) => {
      const dialogRef = service.open(TaskDialogComponent, { data: { uninterruptible } });
      const close = jest.spyOn(dialogRef, 'close');
      Object.assign(dialogRef.componentInstance, { running: true });
      pressEscape();
      expect(close).toHaveBeenCalledTimes(closed ? 1 : 0);
      // The key press must not be consumed, so that the dialog can be
      // closed as soon as the task has finished.
      if (!closed) {
        Object.assign(dialogRef.componentInstance, { running: false });
        pressEscape();
        expect(close).toHaveBeenCalledTimes(1);
      }
    });
  });
});
